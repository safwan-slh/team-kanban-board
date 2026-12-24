import type { TaskPriority } from "@/generated/prisma/enums";
import type { ColumnWithTasks, TaskCardItem } from "@/types/kanban";

export type BoardViewMode = "board" | "list";
export type TaskSortOption = "manual" | "priority" | "dueDate";

const PRIORITY_RANK: Record<TaskPriority, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

export interface FlattenedTaskItem {
  task: TaskCardItem;
  columnId: string;
  columnTitle: string;
  columnPosition: number;
}

export function sortTasks(
  tasks: TaskCardItem[],
  sortBy: TaskSortOption
): TaskCardItem[] {
  const copy = [...tasks];

  if (sortBy === "manual") {
    return copy.sort((a, b) => a.position - b.position);
  }

  if (sortBy === "priority") {
    return copy.sort((a, b) => {
      const diff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (diff !== 0) return diff;
      return a.position - b.position;
    });
  }

  // sortBy === "dueDate": earliest due date first, tasks without dueDate last
  return copy.sort((a, b) => {
    const aTime = a.dueDate ? new Date(a.dueDate).getTime() : Number.POSITIVE_INFINITY;
    const bTime = b.dueDate ? new Date(b.dueDate).getTime() : Number.POSITIVE_INFINITY;
    if (aTime !== bTime) return aTime - bTime;
    return a.position - b.position;
  });
}

export function flattenAndSortTasks(
  columns: ColumnWithTasks[],
  sortBy: TaskSortOption
): FlattenedTaskItem[] {
  const items: FlattenedTaskItem[] = [];
  for (const col of columns) {
    for (const task of col.tasks) {
      items.push({
        task,
        columnId: col.id,
        columnTitle: col.title,
        columnPosition: col.position,
      });
    }
  }

  if (sortBy === "manual") {
    return items.sort((a, b) => {
      if (a.columnPosition !== b.columnPosition) {
        return a.columnPosition - b.columnPosition;
      }
      return a.task.position - b.task.position;
    });
  }

  if (sortBy === "priority") {
    return items.sort((a, b) => {
      const diff =
        PRIORITY_RANK[a.task.priority] - PRIORITY_RANK[b.task.priority];
      if (diff !== 0) return diff;
      if (a.columnPosition !== b.columnPosition) {
        return a.columnPosition - b.columnPosition;
      }
      return a.task.position - b.task.position;
    });
  }

  return items.sort((a, b) => {
    const aTime = a.task.dueDate
      ? new Date(a.task.dueDate).getTime()
      : Number.POSITIVE_INFINITY;
    const bTime = b.task.dueDate
      ? new Date(b.task.dueDate).getTime()
      : Number.POSITIVE_INFINITY;
    if (aTime !== bTime) return aTime - bTime;
    if (a.columnPosition !== b.columnPosition) {
      return a.columnPosition - b.columnPosition;
    }
    return a.task.position - b.task.position;
  });
}
