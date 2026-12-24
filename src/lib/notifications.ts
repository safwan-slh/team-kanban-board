import "server-only";
import type { NotificationType, Prisma } from "@/generated/prisma/client";
import {
  dedupeNotificationPayloads,
  truncateNotificationBody,
} from "@/lib/notification-utils";

type DbClient = Prisma.TransactionClient;

export interface CreateNotificationInput {
  recipientId: string;
  actorId: string;
  workspaceId: string;
  boardId?: string | null;
  taskId?: string | null;
  commentId?: string | null;
  invitationId?: string | null;
  type: NotificationType;
  title: string;
  body?: string | null;
}

export async function createNotifications(
  tx: DbClient,
  inputs: CreateNotificationInput[]
): Promise<number> {
  const deduped = dedupeNotificationPayloads(inputs);
  if (deduped.length === 0) return 0;

  const result = await tx.notification.createMany({
    data: deduped.map((item) => ({
      recipientId: item.recipientId,
      actorId: item.actorId,
      workspaceId: item.workspaceId,
      boardId: item.boardId ?? null,
      taskId: item.taskId ?? null,
      commentId: item.commentId ?? null,
      invitationId: item.invitationId ?? null,
      type: item.type,
      title: item.title,
      body: truncateNotificationBody(item.body),
    })),
  });

  return result.count;
}
