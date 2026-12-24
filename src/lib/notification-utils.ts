export function truncateNotificationBody(
  text: string | null | undefined,
  maxLength = 140
): string | null {
  if (!text) return null;
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return null;
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
}

export function getNotificationHref(input: {
  workspaceId: string;
  boardId: string | null;
  taskId: string | null;
}): string {
  if (input.boardId) {
    const base = `/workspaces/${input.workspaceId}/boards/${input.boardId}`;
    if (input.taskId) {
      return `${base}?task=${encodeURIComponent(input.taskId)}`;
    }
    return base;
  }
  return `/workspaces/${input.workspaceId}`;
}

export function dedupeNotificationPayloads<
  T extends { recipientId: string; actorId: string },
>(items: T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const item of items) {
    if (!item.recipientId || item.recipientId === item.actorId) {
      continue;
    }
    if (seen.has(item.recipientId)) {
      continue;
    }
    seen.add(item.recipientId);
    result.push(item);
  }

  return result;
}
