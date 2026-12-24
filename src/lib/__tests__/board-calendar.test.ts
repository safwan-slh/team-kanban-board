import { describe, expect, it } from "vitest";
import {
  buildMonthCalendarGrid,
  groupTasksByDueDate,
  toDateKey,
} from "@/lib/board-calendar";
import type { FlattenedTaskItem } from "@/lib/task-sort";
import type { TaskCardItem } from "@/types/kanban";

const user = {
  id: "u1",
  name: "Alex Rivera",
  email: "alex@example.com",
  image: null,
};

function makeItem(
  id: string,
  dueDate: string | null
): FlattenedTaskItem {
  const task: TaskCardItem = {
    id,
    columnId: "col-1",
    title: `Task ${id}`,
    description: null,
    priority: "MEDIUM",
    position: 1024,
    dueDate,
    assigneeId: null,
    creatorId: user.id,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    assignee: null,
    creator: user,
    labels: [],
    subtaskSummary: { total: 0, completed: 0 },
    _count: { comments: 0 },
  };
  return {
    task,
    columnId: "col-1",
    columnTitle: "To Do",
    columnPosition: 0,
  };
}

describe("board-calendar", () => {
  it("formats Date objects to YYYY-MM-DD keys", () => {
    expect(toDateKey(new Date(2026, 11, 24))).toBe("2026-12-24");
    expect(toDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("builds a full Sunday-to-Saturday month grid with today flag", () => {
    const today = new Date(2026, 11, 24); // Dec 24, 2026
    const cells = buildMonthCalendarGrid(2026, 11, today);

    expect(cells.length === 35 || cells.length === 42).toBe(true);
    expect(cells[0].dateKey).toBe("2026-11-29"); // Sunday before Tue Dec 1, 2026
    expect(cells.filter((c) => c.isCurrentMonth)).toHaveLength(31);

    const todayCell = cells.find((c) => c.isToday);
    expect(todayCell?.dateKey).toBe("2026-12-24");
    expect(todayCell?.isCurrentMonth).toBe(true);
  });

  it("groups tasks by due date and separates undated tasks", () => {
    const items = [
      makeItem("a", "2026-12-24T12:00:00.000Z"),
      makeItem("b", "2026-12-24T12:00:00.000Z"),
      makeItem("c", "2026-12-30T12:00:00.000Z"),
      makeItem("d", null),
    ];

    const { byDate, undated } = groupTasksByDueDate(items);

    expect(byDate.get("2026-12-24")?.map((i) => i.task.id)).toEqual(["a", "b"]);
    expect(byDate.get("2026-12-30")?.map((i) => i.task.id)).toEqual(["c"]);
    expect(undated.map((i) => i.task.id)).toEqual(["d"]);
  });
});
