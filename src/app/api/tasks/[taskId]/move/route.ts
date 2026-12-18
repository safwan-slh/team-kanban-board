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
import { moveTaskSchema } from "@/lib/validations/task";

type Params = { params: Promise<{ taskId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { taskId } = await params;
    const { session, task, column: sourceColumn, board, role } =
      await requireTaskAccess(taskId);

    if (!canCreateOrEditTask(role)) {
      throw new ApiError(403, "You do not have permission to move tasks");
    }

    const body = await request.json();
    const parsed = moveTaskSchema.parse(body);

    const targetColumn = await prisma.column.findFirst({
      where: {
        id: parsed.targetColumnId,
        boardId: board.id,
      },
      select: {
        id: true,
        title: true,
      },
    });

    if (!targetColumn) {
      throw new ApiError(404, "Target column not found on this board");
    }

    const prevPos = parsed.prevPosition ?? null;
    const nextPos = parsed.nextPosition ?? null;
    const computedPosition = getPositionBetween(prevPos, nextPos);
    const shouldRebalance = needsRebalance(prevPos, nextPos, computedPosition);

    const movedTask = await prisma.$transaction(async (tx) => {
      let updatedTask;

      if (shouldRebalance) {
        const siblings = await tx.task.findMany({
          where: {
            columnId: targetColumn.id,
            id: { not: taskId },
          },
          orderBy: { position: "asc" },
          select: { id: true, position: true },
        });

        let insertIndex = siblings.length;
        if (prevPos !== null) {
          const idx = siblings.findLastIndex((s) => s.position <= prevPos);
          insertIndex = idx >= 0 ? idx + 1 : 0;
        } else if (nextPos !== null) {
          const idx = siblings.findIndex((s) => s.position >= nextPos);
          insertIndex = idx >= 0 ? idx : siblings.length;
        }

        const orderedIds = siblings.map((s) => s.id);
        orderedIds.splice(insertIndex, 0, taskId);
        const positions = rebalancePositions(orderedIds.length);

        await Promise.all(
          orderedIds.map((id, idx) =>
            tx.task.update({
              where: { id },
              data: {
                columnId: targetColumn.id,
                position: positions[idx],
              },
            })
          )
        );

        updatedTask = await tx.task.findUniqueOrThrow({
          where: { id: taskId },
        });
      } else {
        updatedTask = await tx.task.update({
          where: { id: taskId },
          data: {
            columnId: targetColumn.id,
            position: computedPosition,
          },
        });
      }

      if (targetColumn.id !== sourceColumn.id) {
        await recordActivity(tx, {
          boardId: board.id,
          taskId,
          actorId: session.user.id,
          action: "TASK_MOVED",
          metadata: {
            taskTitle: task.title,
            fromColumn: sourceColumn.title,
            toColumn: targetColumn.title,
          },
        });
      } else {
        await tx.board.update({
          where: { id: board.id },
          data: { updatedAt: new Date() },
        });
      }

      return updatedTask;
    });

    return NextResponse.json({ task: movedTask });
  } catch (error) {
    return handleApiError(error);
  }
}
