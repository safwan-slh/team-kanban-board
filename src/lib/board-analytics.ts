import type { TaskPriority } from "@/generated/prisma/enums";
import type { ColumnWithTasks, WorkspaceMemberItem } from "@/types/kanban";

const DONE_COLUMN_PATTERN = /\b(done|completed?|finished|closed|shipped|resolved)\b/i;

export interface ColumnAnalyticsItem {
  columnId: string;
  title: string;
  color: string | null;
  count: number;
  percentage: number;
  wipLimit: number | null;
  isOverWip: boolean;
  isDoneColumn: boolean;
}

export interface PriorityAnalyticsItem {
  priority: TaskPriority;
  label: string;
  count: number;
  percentage: number;
}

export interface AssigneeWorkloadItem {
  userId: string | null;
  name: string;
  image: string | null;
  total: number;
  active: number;
  completed: number;
  overdue: number;
}

export interface BoardAnalytics {
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
  doneColumnTitles: string[];
  overdueCount: number;
  dueSoonCount: number;
  subtaskStats: {
    total: number;
    completed: number;
    rate: number;
  };
  byColumn: ColumnAnalyticsItem[];
  byPriority: PriorityAnalyticsItem[];
  byAssignee: AssigneeWorkloadItem[];
}

/**
 * Resolves which columns represent completed work.
 * Prefers columns matching common completion names ("Done", "Completed", etc.),
 * falling back to the final column when a board has 2+ columns.
 */
export function resolveDoneColumnIds(
  columns: Array<{ id: string; title: string; position: number }>
): Set<string> {
  if (columns.length === 0) return new Set();

  const ordered = [...columns].sort((a, b) => a.position - b.position);
  const namedMatches = ordered.filter((col) =>
    DONE_COLUMN_PATTERN.test(col.title.trim())
  );

  if (namedMatches.length > 0) {
    return new Set(namedMatches.map((col) => col.id));
  }

  if (ordered.length >= 2) {
    return new Set([ordered[ordered.length - 1].id]);
  }

  return new Set();
}

export function computeBoardAnalytics(
  columns: ColumnWithTasks[],
  members: WorkspaceMemberItem[],
  now: Date = new Date()
): BoardAnalytics {
  const orderedCols = [...columns].sort((a, b) => a.position - b.position);
  const doneIds = resolveDoneColumnIds(orderedCols);

  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayStartMs = todayStart.getTime();
  const dueSoonEndMs = todayStartMs + 4 * 24 * 60 * 60 * 1000; // today + next 3 days

  let totalTasks = 0;
  let completedTasks = 0;
  let overdueCount = 0;
  let dueSoonCount = 0;
  let totalSubtasks = 0;
  let completedSubtasks = 0;

  const priorityCounts: Record<TaskPriority, number> = {
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
  };

  const workloadMap = new Map<string, AssigneeWorkloadItem>();
  for (const member of members) {
    workloadMap.set(member.userId, {
      userId: member.userId,
      name: member.user.name,
      image: member.user.image,
      total: 0,
      active: 0,
      completed: 0,
      overdue: 0,
    });
  }

  let unassignedBucket: AssigneeWorkloadItem | null = null;

  for (const col of orderedCols) {
    const isDone = doneIds.has(col.id);

    for (const task of col.tasks) {
      totalTasks += 1;
      if (isDone) {
        completedTasks += 1;
      }

      priorityCounts[task.priority] += 1;
      totalSubtasks += task.subtaskSummary.total;
      completedSubtasks += task.subtaskSummary.completed;

      let isTaskOverdue = false;
      if (!isDone && task.dueDate) {
        const dueMs = new Date(task.dueDate).getTime();
        if (dueMs < todayStartMs) {
          isTaskOverdue = true;
          overdueCount += 1;
        } else if (dueMs < dueSoonEndMs) {
          dueSoonCount += 1;
        }
      }

      if (task.assigneeId) {
        let entry = workloadMap.get(task.assigneeId);
        if (!entry) {
          entry = {
            userId: task.assigneeId,
            name: task.assignee?.name ?? "Unknown Member",
            image: task.assignee?.image ?? null,
            total: 0,
            active: 0,
            completed: 0,
            overdue: 0,
          };
          workloadMap.set(task.assigneeId, entry);
        }
        entry.total += 1;
        if (isDone) entry.completed += 1;
        else entry.active += 1;
        if (isTaskOverdue) entry.overdue += 1;
      } else {
        if (!unassignedBucket) {
          unassignedBucket = {
            userId: null,
            name: "Unassigned",
            image: null,
            total: 0,
            active: 0,
            completed: 0,
            overdue: 0,
          };
        }
        unassignedBucket.total += 1;
        if (isDone) unassignedBucket.completed += 1;
        else unassignedBucket.active += 1;
        if (isTaskOverdue) unassignedBucket.overdue += 1;
      }
    }
  }

  const byColumn: ColumnAnalyticsItem[] = orderedCols.map((col) => {
    const count = col.tasks.length;
    return {
      columnId: col.id,
      title: col.title,
      color: col.color,
      count,
      percentage: totalTasks > 0 ? Math.round((count / totalTasks) * 100) : 0,
      wipLimit: col.wipLimit,
      isOverWip: col.wipLimit !== null && count > col.wipLimit,
      isDoneColumn: doneIds.has(col.id),
    };
  });

  const byPriority: PriorityAnalyticsItem[] = [
    {
      priority: "HIGH",
      label: "High",
      count: priorityCounts.HIGH,
      percentage:
        totalTasks > 0 ? Math.round((priorityCounts.HIGH / totalTasks) * 100) : 0,
    },
    {
      priority: "MEDIUM",
      label: "Medium",
      count: priorityCounts.MEDIUM,
      percentage:
        totalTasks > 0
          ? Math.round((priorityCounts.MEDIUM / totalTasks) * 100)
          : 0,
    },
    {
      priority: "LOW",
      label: "Low",
      count: priorityCounts.LOW,
      percentage:
        totalTasks > 0 ? Math.round((priorityCounts.LOW / totalTasks) * 100) : 0,
    },
  ];

  const byAssignee = Array.from(workloadMap.values()).sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.active !== a.active) return b.active - a.active;
    return a.name.localeCompare(b.name);
  });

  if (unassignedBucket) {
    byAssignee.push(unassignedBucket);
  }

  return {
    totalTasks,
    completedTasks,
    completionRate:
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    doneColumnTitles: orderedCols
      .filter((col) => doneIds.has(col.id))
      .map((col) => col.title),
    overdueCount,
    dueSoonCount,
    subtaskStats: {
      total: totalSubtasks,
      completed: completedSubtasks,
      rate:
        totalSubtasks > 0
          ? Math.round((completedSubtasks / totalSubtasks) * 100)
          : 0,
    },
    byColumn,
    byPriority,
    byAssignee,
  };
}
