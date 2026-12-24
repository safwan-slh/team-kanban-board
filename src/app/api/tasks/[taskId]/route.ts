import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/activity";
import {
  ApiError,
  handleApiError,
  requireTaskAccess,
} from "@/lib/auth-guard";
import { createNotifications } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { canCreateOrEditTask, canDeleteTask } from "@/lib/rbac";
import { updateTaskSchema } from "@/lib/validations/task";

type Params = { params: Promise<{ taskId: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { taskId } = await params;
    await requireTaskAccess(taskId);

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        column: {
          select: {
            id: true,
            title: true,
            boardId: true,
          },
        },
        assignee: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
          },
        },
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
          },
        },
        labels: {
          orderBy: { assignedAt: "asc" },
          include: {
            label: {
              select: {
                id: true,
                boardId: true,
                name: true,
                color: true,
              },
            },
          },
        },
        subtasks: {
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        },
        comments: {
          orderBy: { createdAt: "asc" },
          include: {
            author: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
        activities: {
          orderBy: { createdAt: "desc" },
          take: 30,
          include: {
            actor: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
      },
    });

    if (!task) {
      throw new ApiError(404, "Task not found");
    }

    return NextResponse.json({
      task: {
        ...task,
        labels: task.labels.map((tl) => tl.label),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { taskId } = await params;
    const { session, task, board, role } = await requireTaskAccess(taskId);

    if (!canCreateOrEditTask(role)) {
      throw new ApiError(403, "You do not have permission to edit tasks");
    }

    const body = await request.json();
    const parsed = updateTaskSchema.parse(body);

    let nextAssigneeId: string | null | undefined = undefined;
    if (parsed.assigneeId !== undefined) {
      nextAssigneeId =
        parsed.assigneeId && parsed.assigneeId.length > 0
          ? parsed.assigneeId
          : null;

      if (nextAssigneeId) {
        const assigneeMember = await prisma.workspaceMember.findUnique({
          where: {
            workspaceId_userId: {
              workspaceId: board.workspaceId,
              userId: nextAssigneeId,
            },
          },
          select: { id: true },
        });
        if (!assigneeMember) {
          throw new ApiError(
            400,
            "Assignee must be a member of this workspace"
          );
        }
      }
    }

    const nextLabelIds =
      parsed.labelIds !== undefined
        ? Array.from(new Set(parsed.labelIds))
        : undefined;

    if (nextLabelIds && nextLabelIds.length > 0) {
      const validLabels = await prisma.label.findMany({
        where: {
          boardId: board.id,
          id: { in: nextLabelIds },
        },
        select: { id: true },
      });

      if (validLabels.length !== nextLabelIds.length) {
        throw new ApiError(400, "One or more labels do not belong to this board");
      }
    }

    const changedFields: string[] = [];
    if (parsed.title !== undefined && parsed.title !== task.title) {
      changedFields.push("title");
    }
    if (
      parsed.description !== undefined &&
      (parsed.description || null) !== task.description
    ) {
      changedFields.push("description");
    }
    if (parsed.priority !== undefined && parsed.priority !== task.priority) {
      changedFields.push("priority");
    }
    if (parsed.dueDate !== undefined) {
      const nextDate =
        parsed.dueDate && parsed.dueDate.length > 0
          ? new Date(parsed.dueDate).toISOString()
          : null;
      const prevDate = task.dueDate ? task.dueDate.toISOString() : null;
      if (nextDate !== prevDate) {
        changedFields.push("due date");
      }
    }
    if (nextAssigneeId !== undefined && nextAssigneeId !== task.assigneeId) {
      changedFields.push("assignee");
    }
    if (nextLabelIds !== undefined) {
      const existingTaskLabels = await prisma.taskLabel.findMany({
        where: { taskId },
        select: { labelId: true },
      });
      const prevSet = new Set(existingTaskLabels.map((tl) => tl.labelId));
      const sameLength = prevSet.size === nextLabelIds.length;
      const sameItems =
        sameLength && nextLabelIds.every((id) => prevSet.has(id));
      if (!sameItems) {
        changedFields.push("labels");
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.task.update({
        where: { id: taskId },
        data: {
          title: parsed.title,
          description:
            parsed.description !== undefined
              ? parsed.description && parsed.description.length > 0
                ? parsed.description
                : null
              : undefined,
          priority: parsed.priority,
          dueDate:
            parsed.dueDate !== undefined
              ? parsed.dueDate && parsed.dueDate.length > 0
                ? new Date(parsed.dueDate)
                : null
              : undefined,
          assigneeId: nextAssigneeId,
          labels:
            nextLabelIds !== undefined
              ? {
                  deleteMany: {},
                  create: nextLabelIds.map((labelId) => ({ labelId })),
                }
              : undefined,
        },
        include: {
          assignee: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
          creator: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
          labels: {
            orderBy: { assignedAt: "asc" },
            include: {
              label: {
                select: {
                  id: true,
                  boardId: true,
                  name: true,
                  color: true,
                },
              },
            },
          },
          _count: {
            select: {
              comments: true,
            },
          },
        },
      });

      if (changedFields.length > 0) {
        await recordActivity(tx, {
          boardId: board.id,
          taskId,
          actorId: session.user.id,
          action: "TASK_UPDATED",
          metadata: {
            taskTitle: result.title,
            fields: changedFields,
          },
        });
      }

      if (
        nextAssigneeId &&
        nextAssigneeId !== task.assigneeId &&
        nextAssigneeId !== session.user.id
      ) {
        await createNotifications(tx, [
          {
            recipientId: nextAssigneeId,
            actorId: session.user.id,
            workspaceId: board.workspaceId,
            boardId: board.id,
            taskId,
            type: "TASK_ASSIGNED",
            title: `assigned you to "${result.title}"`,
            body: result.description,
          },
        ]);
      }

      return {
        ...result,
        labels: result.labels.map((tl) => tl.label),
      };
    });

    return NextResponse.json({ task: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { taskId } = await params;
    const { session, task, board, role } = await requireTaskAccess(taskId);

    if (!canDeleteTask(role, task.creatorId === session.user.id)) {
      throw new ApiError(
        403,
        "You can only delete tasks you created unless you are an admin or owner"
      );
    }

    await prisma.$transaction(async (tx) => {
      await recordActivity(tx, {
        boardId: board.id,
        taskId: null,
        actorId: session.user.id,
        action: "TASK_DELETED",
        metadata: {
          taskTitle: task.title,
          columnTitle: task.column.title,
        },
      });

      await tx.task.delete({
        where: { id: taskId },
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
