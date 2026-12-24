import { describe, expect, it } from "vitest";
import {
  flattenAndSortTasks,
  groupFlattenedTasks,
  sortTasks,
} from "@/lib/task-sort";
import type { ColumnWithTasks, TaskCardItem } from "@/types/kanban";

const baseUser = {
  id: "user-1",
  name: "Alex Rivera",
  email: "alex@example.com",
  image: null,
};

function makeTask(
  overrides: Partial<TaskCardItem> & { id: string; title: string }
): TaskCardItem {
  return {
    columnId: "col-1",
    description: null,
    priority: "MEDIUM",
    position: 1000,
    dueDate: null,
    assigneeId: null,
    creatorId: baseUser.id,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    assignee: null,
    creator: baseUser,
    labels: [],
    subtaskSummary: { total: 0, completed: 0 },
    _count: { comments: 0 },
    ...overrides,
  };
}

describe("task-sort", () => {
  const tasks: TaskCardItem[] = [
    makeTask({
      id: "t1",
      title: "Low later",
      priority: "LOW",
      position: 2000,
      dueDate: "2026-12-20T12:00:00.000Z",
    }),
    makeTask({
      id: "t2",
      title: "High no date",
      priority: "HIGH",
      position: 3000,
      dueDate: null,
    }),
    makeTask({
      id: "t3",
      title: "Medium soon",
      priority: "MEDIUM",
      position: 1000,
      dueDate: "2026-12-10T12:00:00.000Z",
    }),
    makeTask({
      id: "t4",
      title: "High earlier position",
      priority: "HIGH",
      position: 1500,
      dueDate: "2026-12-15T12:00:00.000Z",
    }),
  ];

  it("sorts tasks in manual order by position without mutating input", () => {
    const originalIds = tasks.map((t) => t.id);
    const sorted = sortTasks(tasks, "manual");
    expect(sorted.map((t) => t.id)).toEqual(["t3", "t4", "t1", "t2"]);
    expect(tasks.map((t) => t.id)).toEqual(originalIds);
  });

  it("sorts tasks by priority (HIGH -> MEDIUM -> LOW) with position tie-breaker", () => {
    const sorted = sortTasks(tasks, "priority");
    expect(sorted.map((t) => t.id)).toEqual(["t4", "t2", "t3", "t1"]);
  });

  it("sorts tasks by due date ascending with undated tasks last", () => {
    const sorted = sortTasks(tasks, "dueDate");
    expect(sorted.map((t) => t.id)).toEqual(["t3", "t4", "t1", "t2"]);
  });

  it("flattens and sorts tasks across columns for list view", () => {
    const columns: ColumnWithTasks[] = [
      {
        id: "col-2",
        boardId: "board-1",
        title: "In Progress",
        position: 1,
        color: "blue",
        wipLimit: 3,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
        tasks: [
          makeTask({
            id: "b1",
            columnId: "col-2",
            title: "Active high",
            priority: "HIGH",
            position: 1000,
            dueDate: "2026-12-05T12:00:00.000Z",
          }),
        ],
      },
      {
        id: "col-1",
        boardId: "board-1",
        title: "To Do",
        position: 0,
        color: null,
        wipLimit: null,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
        tasks: [
          makeTask({
            id: "a1",
            columnId: "col-1",
            title: "Backlog low",
            priority: "LOW",
            position: 1000,
            dueDate: null,
          }),
          makeTask({
            id: "a2",
            columnId: "col-1",
            title: "Backlog high",
            priority: "HIGH",
            position: 2000,
            dueDate: "2026-12-08T12:00:00.000Z",
          }),
        ],
      },
    ];

    expect(
      flattenAndSortTasks(columns, "manual").map((item) => item.task.id)
    ).toEqual(["a1", "a2", "b1"]);

    expect(
      flattenAndSortTasks(columns, "priority").map((item) => item.task.id)
    ).toEqual(["a2", "b1", "a1"]);

    expect(
      flattenAndSortTasks(columns, "dueDate").map((item) => item.task.id)
    ).toEqual(["b1", "a2", "a1"]);
  });

  it("groups flattened tasks by status, priority, and assignee", () => {
    const userB = {
      id: "user-2",
      name: "Bianca Chen",
      email: "bianca@example.com",
      image: null,
    };

    const columns: ColumnWithTasks[] = [
      {
        id: "col-1",
        boardId: "board-1",
        title: "To Do",
        position: 0,
        color: "blue",
        wipLimit: null,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
        tasks: [
          makeTask({
            id: "t1",
            columnId: "col-1",
            title: "Unassigned low",
            priority: "LOW",
            position: 1000,
            assigneeId: null,
            assignee: null,
          }),
          makeTask({
            id: "t2",
            columnId: "col-1",
            title: "Bianca high",
            priority: "HIGH",
            position: 2000,
            assigneeId: userB.id,
            assignee: userB,
          }),
        ],
      },
      {
        id: "col-2",
        boardId: "board-1",
        title: "Done",
        position: 1,
        color: "emerald",
        wipLimit: null,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
        tasks: [
          makeTask({
            id: "t3",
            columnId: "col-2",
            title: "Alex high",
            priority: "HIGH",
            position: 1000,
            assigneeId: baseUser.id,
            assignee: baseUser,
          }),
        ],
      },
    ];

    const flattened = flattenAndSortTasks(columns, "manual");

    const byStatus = groupFlattenedTasks(flattened, "status", columns);
    expect(byStatus.map((g) => [g.label, g.items.length])).toEqual([
      ["To Do", 2],
      ["Done", 1],
    ]);

    const byPriority = groupFlattenedTasks(flattened, "priority", columns);
    expect(byPriority.map((g) => [g.priority, g.items.length])).toEqual([
      ["HIGH", 2],
      ["LOW", 1],
    ]);

    const byAssignee = groupFlattenedTasks(flattened, "assignee", columns);
    expect(byAssignee.map((g) => [g.label, g.items.length])).toEqual([
      ["Alex Rivera", 1],
      ["Bianca Chen", 1],
      ["Unassigned", 1],
    ]);
  });
});
