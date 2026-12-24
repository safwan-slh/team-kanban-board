import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/activity";
import {
  ApiError,
  handleApiError,
  requireBoardAccess,
} from "@/lib/auth-guard";
import { getPositionBetween } from "@/lib/fractional-index";
import { createNotifications } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { canCreateOrEditTask } from "@/lib/rbac";
import { createTaskSchema } from "@/lib/validations/task";

type Params = { params: Promise<{ boardId: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const { boardId } = await params;
    const { session, board, role } = await requireBoardAccess(boardId);

    if (!canCreateOrEditTask(role)) {
      throw new ApiError(403, "You do not have permission to create tasks");
    }

    const body = await request.json();
    const parsed = createTaskSchema.parse(body);

    const column = await prisma.column.findFirst({
      where: {
        id: parsed.columnId,
        boardId,
      },
      select: { id: true, title: true },
    });

    if (!column) {
      throw new ApiError(404, "Column not found on this board");
    }

    const assigneeId =
      parsed.assigneeId && parsed.assigneeId.length > 0
        ? parsed.assigneeId
        : null;

    if (assigneeId) {
      const assigneeMember = await prisma.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: board.workspaceId,
            userId: assigneeId,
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

    const uniqueLabelIds = parsed.labelIds
      ? Array.from(new Set(parsed.labelIds))
      : [];

    if (uniqueLabelIds.length > 0) {
      const validLabels = await prisma.label.findMany({
        where: {
          boardId,
          id: { in: uniqueLabelIds },
        },
        select: { id: true },
      });

      if (validLabels.length !== uniqueLabelIds.length) {
        throw new ApiError(400, "One or more labels do not belong to this board");
      }
    }

    const task = await prisma.$transaction(async (tx) => {
      const lastTask = await tx.task.findFirst({
        where: { columnId: column.id },
        orderBy: { position: "desc" },
        select: { position: true },
      });

      const position = getPositionBetween(lastTask?.position ?? null, null);

      const created = await tx.task.create({
        data: {
          columnId: column.id,
          title: parsed.title,
          description:
            parsed.description && parsed.description.length > 0
              ? parsed.description
              : null,
          priority: parsed.priority ?? "MEDIUM",
          position,
          dueDate:
            parsed.dueDate && parsed.dueDate.length > 0
              ? new Date(parsed.dueDate)
              : null,
          assigneeId,
          creatorId: session.user.id,
          labels:
            uniqueLabelIds.length > 0
              ? {
                  create: uniqueLabelIds.map((labelId) => ({ labelId })),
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

      await recordActivity(tx, {
        boardId,
        taskId: created.id,
        actorId: session.user.id,
        action: "TASK_CREATED",
        metadata: {
          taskTitle: created.title,
          columnTitle: column.title,
        },
      });

      if (assigneeId) {
        await createNotifications(tx, [
          {
            recipientId: assigneeId,
            actorId: session.user.id,
            workspaceId: board.workspaceId,
            boardId,
            taskId: created.id,
            type: "TASK_ASSIGNED",
            title: `assigned you to "${created.title}"`,
            body: created.description,
          },
        ]);
      }

      return {
        ...created,
        labels: created.labels.map((tl) => tl.label),
        subtaskSummary: {
          total: 0,
          completed: 0,
        },
      };
    });

    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
