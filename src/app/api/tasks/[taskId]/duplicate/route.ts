import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/activity";
import {
  ApiError,
  handleApiError,
  requireTaskAccess,
} from "@/lib/auth-guard";
import {
  getPositionBetween,
  needsRebalance,
  rebalancePositions,
} from "@/lib/fractional-index";
import { prisma } from "@/lib/prisma";
import { canCreateOrEditTask } from "@/lib/rbac";
import { buildDuplicateTaskTitle } from "@/lib/task-duplicate";

type Params = { params: Promise<{ taskId: string }> };

export async function POST(_request: Request, { params }: Params) {
  try {
    const { taskId } = await params;
    const { session, column, board, role } = await requireTaskAccess(taskId);

    if (!canCreateOrEditTask(role)) {
      throw new ApiError(403, "You do not have permission to duplicate tasks");
    }

    const duplicated = await prisma.$transaction(async (tx) => {
      const source = await tx.task.findUnique({
        where: { id: taskId },
        include: {
          labels: {
            orderBy: { assignedAt: "asc" },
            include: {
              label: {
                select: {
                  id: true,
                  boardId: true,
                },
              },
            },
          },
          subtasks: {
            orderBy: [{ position: "asc" }, { createdAt: "asc" }],
            select: {
              title: true,
              position: true,
            },
          },
        },
      });

      if (!source) {
        throw new ApiError(404, "Task not found");
      }

      let validAssigneeId: string | null = source.assigneeId;
      if (validAssigneeId) {
        const assigneeMember = await tx.workspaceMember.findUnique({
          where: {
            workspaceId_userId: {
              workspaceId: board.workspaceId,
              userId: validAssigneeId,
            },
          },
          select: { id: true },
        });
        if (!assigneeMember) {
          validAssigneeId = null;
        }
      }

      const validLabelIds = Array.from(
        new Set(
          source.labels
            .filter((tl) => tl.label.boardId === board.id)
            .map((tl) => tl.label.id)
        )
      );

      const nextSibling = await tx.task.findFirst({
        where: {
          columnId: source.columnId,
          position: { gt: source.position },
        },
        orderBy: { position: "asc" },
        select: { position: true },
      });

      let duplicatePosition = getPositionBetween(
        source.position,
        nextSibling?.position ?? null
      );

      if (
        needsRebalance(
          source.position,
          nextSibling?.position ?? null,
          duplicatePosition
        )
      ) {
        const siblings = await tx.task.findMany({
          where: { columnId: source.columnId },
          orderBy: { position: "asc" },
          select: { id: true },
        });
        const sourceIdx = siblings.findIndex((s) => s.id === source.id);
        const insertIdx = sourceIdx >= 0 ? sourceIdx + 1 : siblings.length;
        const positions = rebalancePositions(siblings.length + 1);

        await Promise.all(
          siblings.map((sibling, idx) => {
            const slot = idx < insertIdx ? idx : idx + 1;
            return tx.task.update({
              where: { id: sibling.id },
              data: { position: positions[slot] },
            });
          })
        );

        duplicatePosition = positions[insertIdx];
      }

      const duplicateTitle = buildDuplicateTaskTitle(source.title);

      const created = await tx.task.create({
        data: {
          columnId: source.columnId,
          title: duplicateTitle,
          description: source.description,
          priority: source.priority,
          position: duplicatePosition,
          dueDate: source.dueDate,
          assigneeId: validAssigneeId,
          creatorId: session.user.id,
          labels:
            validLabelIds.length > 0
              ? {
                  create: validLabelIds.map((labelId) => ({ labelId })),
                }
              : undefined,
          subtasks:
            source.subtasks.length > 0
              ? {
                  create: source.subtasks.map((subtask, idx) => ({
                    title: subtask.title,
                    completed: false,
                    position: idx,
                  })),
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
          subtasks: {
            select: {
              completed: true,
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
        boardId: board.id,
        taskId: created.id,
        actorId: session.user.id,
        action: "TASK_CREATED",
        metadata: {
          taskTitle: created.title,
          columnTitle: column.title,
          duplicatedFrom: source.title,
        },
      });

      const { subtasks, labels: taskLabels, ...rest } = created;
      return {
        ...rest,
        labels: taskLabels.map((tl) => tl.label),
        subtaskSummary: {
          total: subtasks.length,
          completed: subtasks.filter((s) => s.completed).length,
        },
      };
    });

    return NextResponse.json({ task: duplicated }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
