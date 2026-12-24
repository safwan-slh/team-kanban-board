import type { WorkspaceRole } from "@/generated/prisma/enums";
import { BOARD_COLOR_LIST, type BoardColorConfig } from "@/lib/board-colors";
import type { BoardSummary, WorkspaceSummary } from "@/types/kanban";

export type WorkspaceRoleFilter = "ALL" | WorkspaceRole;
export type WorkspaceSortOption = "updated" | "name" | "boards" | "members";
export type BoardSortOption = "updated" | "name" | "tasks" | "progress";

/**
 * Generates a 1-2 character uppercase monogram for a workspace name.
 */
export function getWorkspaceMonogram(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return "WS";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

/**
 * Returns a deterministic color config for a workspace based on its id or name.
 */
export function getWorkspaceAccent(seed: string): BoardColorConfig {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  // Skip slate (index 0) when possible for richer visual distinction, or cycle all 8
  const palette = BOARD_COLOR_LIST.slice(1);
  return palette[hash % palette.length] ?? BOARD_COLOR_LIST[0];
}

export function getBoardCompletionRate(
  completedTaskCount: number,
  taskCount: number
): number {
  if (taskCount <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((completedTaskCount / taskCount) * 100)));
}

export function filterAndSortWorkspaces(
  workspaces: WorkspaceSummary[],
  options: {
    search?: string;
    role?: WorkspaceRoleFilter;
    sort?: WorkspaceSortOption;
  }
): WorkspaceSummary[] {
  const query = (options.search ?? "").trim().toLowerCase();
  const role = options.role ?? "ALL";
  const sort = options.sort ?? "updated";

  const filtered = workspaces.filter((ws) => {
    if (role !== "ALL" && ws.role !== role) {
      return false;
    }
    if (query && !ws.name.toLowerCase().includes(query)) {
      return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (sort) {
      case "name":
        return a.name.localeCompare(b.name);
      case "boards":
        if (b.boardCount !== a.boardCount) return b.boardCount - a.boardCount;
        return a.name.localeCompare(b.name);
      case "members":
        if (b.memberCount !== a.memberCount)
          return b.memberCount - a.memberCount;
        return a.name.localeCompare(b.name);
      case "updated":
      default: {
        const timeA = new Date(a.updatedAt ?? a.createdAt).getTime();
        const timeB = new Date(b.updatedAt ?? b.createdAt).getTime();
        if (timeB !== timeA) return timeB - timeA;
        return a.name.localeCompare(b.name);
      }
    }
  });
}

export function filterAndSortBoards(
  boards: BoardSummary[],
  options: {
    search?: string;
    sort?: BoardSortOption;
  }
): BoardSummary[] {
  const query = (options.search ?? "").trim().toLowerCase();
  const sort = options.sort ?? "updated";

  const filtered = boards.filter((board) => {
    if (!query) return true;
    const titleMatch = board.title.toLowerCase().includes(query);
    const descMatch = (board.description ?? "").toLowerCase().includes(query);
    return titleMatch || descMatch;
  });

  return [...filtered].sort((a, b) => {
    switch (sort) {
      case "name":
        return a.title.localeCompare(b.title);
      case "tasks":
        if (b.taskCount !== a.taskCount) return b.taskCount - a.taskCount;
        return a.title.localeCompare(b.title);
      case "progress": {
        const rateA = getBoardCompletionRate(
          a.completedTaskCount ?? 0,
          a.taskCount
        );
        const rateB = getBoardCompletionRate(
          b.completedTaskCount ?? 0,
          b.taskCount
        );
        if (rateB !== rateA) return rateB - rateA;
        if (b.taskCount !== a.taskCount) return b.taskCount - a.taskCount;
        return a.title.localeCompare(b.title);
      }
      case "updated":
      default: {
        const timeA = new Date(a.updatedAt).getTime();
        const timeB = new Date(b.updatedAt).getTime();
        if (timeB !== timeA) return timeB - timeA;
        return a.title.localeCompare(b.title);
      }
    }
  });
}
