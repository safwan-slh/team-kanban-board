import type { FlattenedTaskItem } from "@/lib/task-sort";

export interface CalendarDayCell {
  dateKey: string;
  year: number;
  monthIndex: number;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
}

/**
 * Formats a Date or ISO date string into a local YYYY-MM-DD key.
 */
export function toDateKey(input: Date | string): string {
  const date = typeof input === "string" ? new Date(input) : input;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Builds a Sunday-to-Saturday calendar grid (35 or 42 cells) for the given month.
 */
export function buildMonthCalendarGrid(
  year: number,
  monthIndex: number,
  today: Date = new Date()
): CalendarDayCell[] {
  const todayKey = toDateKey(today);
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startDayOfWeek = firstOfMonth.getDay(); // 0 = Sun ... 6 = Sat
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const totalCells = startDayOfWeek + daysInMonth > 35 ? 42 : 35;
  const gridStartDate = new Date(year, monthIndex, 1 - startDayOfWeek);

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const cellDate = new Date(
      gridStartDate.getFullYear(),
      gridStartDate.getMonth(),
      gridStartDate.getDate() + i
    );
    const dateKey = toDateKey(cellDate);
    cells.push({
      dateKey,
      year: cellDate.getFullYear(),
      monthIndex: cellDate.getMonth(),
      dayNumber: cellDate.getDate(),
      isCurrentMonth:
        cellDate.getFullYear() === year && cellDate.getMonth() === monthIndex,
      isToday: dateKey === todayKey,
    });
  }

  return cells;
}

/**
 * Groups flattened tasks by their local YYYY-MM-DD due date key, separating undated tasks.
 */
export function groupTasksByDueDate(items: FlattenedTaskItem[]): {
  byDate: Map<string, FlattenedTaskItem[]>;
  undated: FlattenedTaskItem[];
} {
  const byDate = new Map<string, FlattenedTaskItem[]>();
  const undated: FlattenedTaskItem[] = [];

  for (const item of items) {
    if (!item.task.dueDate) {
      undated.push(item);
      continue;
    }
    const key = toDateKey(item.task.dueDate);
    const existing = byDate.get(key);
    if (existing) {
      existing.push(item);
    } else {
      byDate.set(key, [item]);
    }
  }

  return { byDate, undated };
}
