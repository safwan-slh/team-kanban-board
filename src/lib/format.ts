import type { ActivityAction } from "@/generated/prisma/enums";

export function getInitials(name: string | null | undefined): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatRelativeTime(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (diffSeconds < 10) return "just now";
  if (diffSeconds < 60) return `${diffSeconds}s ago`;

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year:
      date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
}

export function formatDueDate(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function isOverdue(dueDate: Date | string | null | undefined): boolean {
  if (!dueDate) return false;
  const date = typeof dueDate === "string" ? new Date(dueDate) : dueDate;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  return date.getTime() < todayStart.getTime();
}

export function formatActivityMessage(
  action: ActivityAction,
  metadata?: Record<string, unknown> | null,
  taskTitleFallback?: string | null
): string {
  const taskTitle =
    (typeof metadata?.taskTitle === "string" && metadata.taskTitle) ||
    taskTitleFallback ||
    "a task";

  switch (action) {
    case "BOARD_CREATED":
      return `created board "${String(metadata?.boardTitle ?? "Untitled")}"`;
    case "BOARD_UPDATED":
      return `updated board settings`;
    case "COLUMN_CREATED":
      return `added column "${String(metadata?.columnTitle ?? "Untitled")}"`;
    case "COLUMN_RENAMED":
      return `renamed column "${String(metadata?.oldTitle ?? "")}" to "${String(metadata?.newTitle ?? "")}"`;
    case "COLUMN_DELETED":
      return `deleted column "${String(metadata?.columnTitle ?? "Untitled")}"`;
    case "COLUMN_REORDERED":
      return `reordered board columns`;
    case "TASK_CREATED": {
      const duplicatedFrom =
        typeof metadata?.duplicatedFrom === "string" && metadata.duplicatedFrom
          ? metadata.duplicatedFrom
          : null;
      if (duplicatedFrom) {
        return `duplicated "${duplicatedFrom}" as "${taskTitle}"`;
      }
      return `created "${taskTitle}" in ${String(metadata?.columnTitle ?? "board")}`;
    }
    case "TASK_UPDATED": {
      const fields = Array.isArray(metadata?.fields)
        ? (metadata.fields as string[]).join(", ")
        : "details";
      return `updated ${fields} on "${taskTitle}"`;
    }
    case "TASK_MOVED":
      return `moved "${taskTitle}" from ${String(metadata?.fromColumn ?? "a column")} to ${String(metadata?.toColumn ?? "another column")}`;
    case "TASK_DELETED":
      return `deleted task "${taskTitle}"`;
    case "COMMENT_ADDED":
      return `commented on "${taskTitle}"`;
    default:
      return "performed an action";
  }
}
