import "server-only";
import type { ActivityAction, Prisma } from "@/generated/prisma/client";

type DbClient = Prisma.TransactionClient;

export async function recordActivity(
  tx: DbClient,
  input: {
    boardId: string;
    taskId?: string | null;
    actorId: string;
    action: ActivityAction;
    metadata?: Record<string, unknown>;
  }
) {
  await tx.activityLog.create({
    data: {
      boardId: input.boardId,
      taskId: input.taskId ?? null,
      actorId: input.actorId,
      action: input.action,
      metadata: (input.metadata ?? undefined) as
        | Prisma.InputJsonValue
        | undefined,
    },
  });

  await tx.board.update({
    where: { id: input.boardId },
    data: { updatedAt: new Date() },
  });
}
