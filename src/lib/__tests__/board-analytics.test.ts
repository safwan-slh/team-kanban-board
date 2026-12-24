import { describe, expect, it } from "vitest";
import {
  computeBoardAnalytics,
  resolveDoneColumnIds,
} from "@/lib/board-analytics";
import type {
  ColumnWithTasks,
  TaskCardItem,
  WorkspaceMemberItem,
} from "@/types/kanban";

const alex = {
  id: "u-alex",
  name: "Alex Rivera",
  email: "alex@example.com",
  image: null,
};

const bianca = {
  id: "u-bianca",
  name: "Bianca Chen",
  email: "bianca@example.com",
  image: null,
};

const members: WorkspaceMemberItem[] = [
  { id: "m1", userId: alex.id, role: "OWNER", user: alex },
  { id: "m2", userId: bianca.id, role: "MEMBER", user: bianca },
];

function makeTask(
  overrides: Partial<TaskCardItem> & { id: string; columnId: string }
): TaskCardItem {
  return {
    title: `Task ${overrides.id}`,
    description: null,
    priority: "MEDIUM",
    position: 1024,
    dueDate: null,
    assigneeId: null,
    creatorId: alex.id,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    assignee: null,
    creator: alex,
    labels: [],
    subtaskSummary: { total: 0, completed: 0 },
    _count: { comments: 0 },
    ...overrides,
  };
}

describe("board-analytics", () => {
  it("resolves Done columns by keyword and falls back to the last column", () => {
    const standardCols: ColumnWithTasks[] = [
      {
        id: "c1",
        boardId: "b1",
        title: "To Do",
        position: 0,
        color: null,
        wipLimit: null,
        createdAt: "",
        updatedAt: "",
        tasks: [],
      },
      {
        id: "c2",
        boardId: "b1",
        title: "Done",
        position: 1,
        color: "emerald",
        wipLimit: null,
        createdAt: "",
        updatedAt: "",
        tasks: [],
      },
    ];
    expect(Array.from(resolveDoneColumnIds(standardCols))).toEqual(["c2"]);

    const customCols: ColumnWithTasks[] = [
      { ...standardCols[0], id: "x1", title: "Backlog", position: 0 },
      { ...standardCols[0], id: "x2", title: "Production", position: 1 },
    ];
    expect(Array.from(resolveDoneColumnIds(customCols))).toEqual(["x2"]);
  });

  it("computes completion rate, overdue exclusions for done tasks, priority breakdown, and team workload", () => {
    const now = new Date("2026-12-24T12:00:00.000Z");

    const columns: ColumnWithTasks[] = [
      {
        id: "c-todo",
        boardId: "b1",
        title: "To Do",
        position: 0,
        color: "blue",
        wipLimit: 1,
        createdAt: "",
        updatedAt: "",
        tasks: [
          makeTask({
            id: "t1",
            columnId: "c-todo",
            priority: "HIGH",
            dueDate: "2026-12-20T12:00:00.000Z", // overdue
            assigneeId: alex.id,
            assignee: alex,
            subtaskSummary: { total: 4, completed: 2 },
          }),
          makeTask({
            id: "t2",
            columnId: "c-todo",
            priority: "LOW",
            dueDate: "2026-12-26T12:00:00.000Z", // due soon (within 3d)
            assigneeId: null,
            assignee: null,
          }),
        ],
      },
      {
        id: "c-done",
        boardId: "b1",
        title: "Done",
        position: 1,
        color: "emerald",
        wipLimit: null,
        createdAt: "",
        updatedAt: "",
        tasks: [
          makeTask({
            id: "t3",
            columnId: "c-done",
            priority: "HIGH",
            dueDate: "2026-12-10T12:00:00.000Z", // past date, but already Done -> NOT overdue
            assigneeId: alex.id,
            assignee: alex,
            subtaskSummary: { total: 2, completed: 2 },
          }),
          makeTask({
            id: "t4",
            columnId: "c-done",
            priority: "MEDIUM",
            assigneeId: bianca.id,
            assignee: bianca,
          }),
        ],
      },
    ];

    const stats = computeBoardAnalytics(columns, members, now);

    expect(stats.totalTasks).toBe(4);
    expect(stats.completedTasks).toBe(2);
    expect(stats.completionRate).toBe(50);
    expect(stats.doneColumnTitles).toEqual(["Done"]);
    expect(stats.overdueCount).toBe(1);
    expect(stats.dueSoonCount).toBe(1);
    expect(stats.subtaskStats).toEqual({ total: 6, completed: 4, rate: 67 });

    // Column WIP warning
    expect(stats.byColumn[0].isOverWip).toBe(true);
    expect(stats.byColumn[1].isOverWip).toBe(false);

    // Priority counts
    expect(stats.byPriority.map((p) => [p.priority, p.count])).toEqual([
      ["HIGH", 2],
      ["MEDIUM", 1],
      ["LOW", 1],
    ]);

    // Team workload sorted by total desc, Unassigned at end
    expect(
      stats.byAssignee.map((a) => ({
        name: a.name,
        total: a.total,
        active: a.active,
        completed: a.completed,
        overdue: a.overdue,
      }))
    ).toEqual([
      { name: "Alex Rivera", total: 2, active: 1, completed: 1, overdue: 1 },
      { name: "Bianca Chen", total: 1, active: 0, completed: 1, overdue: 0 },
      { name: "Unassigned", total: 1, active: 1, completed: 0, overdue: 0 },
    ]);
  });
});
