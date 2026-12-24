import { describe, expect, it } from "vitest";
import {
  BOARD_TEMPLATE_KEYS,
  BOARD_TEMPLATE_LIST,
  getBoardTemplate,
} from "@/lib/board-templates";
import { createBoardSchema } from "@/lib/validations/board";
import {
  filterAndSortBoards,
  filterAndSortWorkspaces,
  getBoardCompletionRate,
  getWorkspaceAccent,
  getWorkspaceMonogram,
} from "@/lib/workspace-utils";
import type { BoardSummary, WorkspaceSummary } from "@/types/kanban";

describe("board-templates", () => {
  it("provides all 4 expected starter templates with columns", () => {
    expect(BOARD_TEMPLATE_KEYS).toEqual([
      "blank",
      "software-sprint",
      "bug-triage",
      "content-calendar",
    ]);
    expect(BOARD_TEMPLATE_LIST).toHaveLength(4);
    for (const tpl of BOARD_TEMPLATE_LIST) {
      expect(tpl.columns.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("resolves valid template keys and returns null for unknown keys", () => {
    expect(getBoardTemplate("software-sprint")?.name).toBe("Software Sprint");
    expect(getBoardTemplate("bug-triage")?.labels.length).toBeGreaterThan(0);
    expect(getBoardTemplate("unknown")).toBeNull();
    expect(getBoardTemplate(null)).toBeNull();
  });

  it("validates createBoardSchema with optional template", () => {
    expect(
      createBoardSchema.safeParse({
        title: "Sprint 12",
        template: "software-sprint",
      }).success
    ).toBe(true);
    expect(
      createBoardSchema.safeParse({
        title: "No Template",
      }).success
    ).toBe(true);
    expect(
      createBoardSchema.safeParse({
        title: "Bad Template",
        template: "invalid-template",
      }).success
    ).toBe(false);
  });
});

describe("workspace-utils", () => {
  it("generates deterministic monograms and accent colors", () => {
    expect(getWorkspaceMonogram("Design Systems")).toBe("DS");
    expect(getWorkspaceMonogram("Engineering")).toBe("EN");
    expect(getWorkspaceMonogram("   ")).toBe("WS");

    const accentA = getWorkspaceAccent("ws-123");
    const accentB = getWorkspaceAccent("ws-123");
    expect(accentA.key).toBe(accentB.key);
  });

  it("computes clamped board completion rates", () => {
    expect(getBoardCompletionRate(0, 0)).toBe(0);
    expect(getBoardCompletionRate(3, 4)).toBe(75);
    expect(getBoardCompletionRate(5, 5)).toBe(100);
    expect(getBoardCompletionRate(10, 5)).toBe(100);
  });

  it("filters and sorts workspaces by search, role, and sort option", () => {
    const workspaces: WorkspaceSummary[] = [
      {
        id: "1",
        name: "Bravo Core",
        role: "OWNER",
        joinedAt: "2026-01-01T00:00:00Z",
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-12-20T00:00:00Z",
        memberCount: 2,
        boardCount: 5,
      },
      {
        id: "2",
        name: "Alpha Ops",
        role: "ADMIN",
        joinedAt: "2026-01-02T00:00:00Z",
        createdAt: "2026-01-02T00:00:00Z",
        updatedAt: "2026-12-24T00:00:00Z",
        memberCount: 8,
        boardCount: 2,
      },
      {
        id: "3",
        name: "Charlie Growth",
        role: "MEMBER",
        joinedAt: "2026-01-03T00:00:00Z",
        createdAt: "2026-01-03T00:00:00Z",
        updatedAt: "2026-12-22T00:00:00Z",
        memberCount: 4,
        boardCount: 3,
      },
    ];

    expect(
      filterAndSortWorkspaces(workspaces, { sort: "updated" }).map((w) => w.id)
    ).toEqual(["2", "3", "1"]);

    expect(
      filterAndSortWorkspaces(workspaces, { sort: "name" }).map((w) => w.id)
    ).toEqual(["2", "1", "3"]);

    expect(
      filterAndSortWorkspaces(workspaces, { sort: "boards" }).map((w) => w.id)
    ).toEqual(["1", "3", "2"]);

    expect(
      filterAndSortWorkspaces(workspaces, { sort: "members" }).map((w) => w.id)
    ).toEqual(["2", "3", "1"]);

    expect(
      filterAndSortWorkspaces(workspaces, { role: "ADMIN" }).map((w) => w.id)
    ).toEqual(["2"]);

    expect(
      filterAndSortWorkspaces(workspaces, { search: "charlie" }).map(
        (w) => w.id
      )
    ).toEqual(["3"]);
  });

  it("filters and sorts boards by search, updated, name, tasks, and progress", () => {
    const boards: BoardSummary[] = [
      {
        id: "b1",
        workspaceId: "ws-1",
        title: "Roadmap",
        description: "Q1 product goals",
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-12-20T00:00:00Z",
        columnCount: 4,
        taskCount: 10,
        completedTaskCount: 2,
      },
      {
        id: "b2",
        workspaceId: "ws-1",
        title: "Bug Triage",
        description: "Critical production issues",
        createdAt: "2026-01-02T00:00:00Z",
        updatedAt: "2026-12-24T00:00:00Z",
        columnCount: 5,
        taskCount: 4,
        completedTaskCount: 3,
      },
      {
        id: "b3",
        workspaceId: "ws-1",
        title: "Alpha Launch",
        description: null,
        createdAt: "2026-01-03T00:00:00Z",
        updatedAt: "2026-12-22T00:00:00Z",
        columnCount: 3,
        taskCount: 0,
        completedTaskCount: 0,
      },
    ];

    expect(
      filterAndSortBoards(boards, { sort: "updated" }).map((b) => b.id)
    ).toEqual(["b2", "b3", "b1"]);

    expect(
      filterAndSortBoards(boards, { sort: "name" }).map((b) => b.id)
    ).toEqual(["b3", "b2", "b1"]);

    expect(
      filterAndSortBoards(boards, { sort: "tasks" }).map((b) => b.id)
    ).toEqual(["b1", "b2", "b3"]);

    expect(
      filterAndSortBoards(boards, { sort: "progress" }).map((b) => b.id)
    ).toEqual(["b2", "b1", "b3"]);

    expect(
      filterAndSortBoards(boards, { search: "critical" }).map((b) => b.id)
    ).toEqual(["b2"]);
  });
});
