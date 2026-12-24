import type { TaskPriority } from "@/generated/prisma/enums";
import type {
  ColumnWithTasks,
  TaskCardItem,
  UserSummary,
} from "@/types/kanban";

export type BoardViewMode = "board" | "list" | "calendar";
export type TaskSortOption = "manual" | "priority" | "dueDate";
export type ListGroupByOption = "none" | "status" | "priority" | "assignee";

export interface TaskGroup {
  key: string;
  label: string;
  color?: string | null;
  priority?: TaskPriority;
  assignee?: UserSummary | null;
  items: FlattenedTaskItem[];
}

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

const PRIORITY_ORDER: { value: TaskPriority; label: string }[] = [
  { value: "HIGH", label: "High Priority" },
  { value: "MEDIUM", label: "Medium Priority" },
  { value: "LOW", label: "Low Priority" },
];

export function groupFlattenedTasks(
  items: FlattenedTaskItem[],
  groupBy: ListGroupByOption,
  columns: ColumnWithTasks[]
): TaskGroup[] {
  if (groupBy === "none") {
    return items.length > 0
      ? [{ key: "all", label: "All Tasks", items }]
      : [];
  }

  if (groupBy === "status") {
    const orderedCols = [...columns].sort((a, b) => a.position - b.position);
    const byCol = new Map<string, FlattenedTaskItem[]>();
    for (const item of items) {
      const bucket = byCol.get(item.columnId);
      if (bucket) {
        bucket.push(item);
      } else {
        byCol.set(item.columnId, [item]);
      }
    }

    const groups: TaskGroup[] = [];
    for (const col of orderedCols) {
      const colItems = byCol.get(col.id);
      if (colItems && colItems.length > 0) {
        groups.push({
          key: `status:${col.id}`,
          label: col.title,
          color: col.color,
          items: colItems,
        });
      }
    }
    return groups;
  }

  if (groupBy === "priority") {
    const groups: TaskGroup[] = [];
    for (const p of PRIORITY_ORDER) {
      const matching = items.filter((item) => item.task.priority === p.value);
      if (matching.length > 0) {
        groups.push({
          key: `priority:${p.value}`,
          label: p.label,
          priority: p.value,
          items: matching,
        });
      }
    }
    return groups;
  }

  // groupBy === "assignee"
  const byAssignee = new Map<
    string,
    { label: string; assignee: UserSummary | null; items: FlattenedTaskItem[] }
  >();

  for (const item of items) {
    const key = item.task.assigneeId ?? "__UNASSIGNED__";
    const existing = byAssignee.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      byAssignee.set(key, {
        label: item.task.assignee?.name ?? "Unassigned",
        assignee: item.task.assignee,
        items: [item],
      });
    }
  }

  return Array.from(byAssignee.entries())
    .sort(([keyA, groupA], [keyB, groupB]) => {
      if (keyA === "__UNASSIGNED__") return 1;
      if (keyB === "__UNASSIGNED__") return -1;
      return groupA.label.localeCompare(groupB.label);
    })
    .map(([key, group]) => ({
      key: `assignee:${key}`,
      label: group.label,
      assignee: group.assignee,
      items: group.items,
    }));
}
