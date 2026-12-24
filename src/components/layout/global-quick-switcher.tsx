"use client";

import {
  ArrowRight,
  FolderKanban,
  LayoutGrid,
  Link2,
  Plus,
  Search,
  Settings,
  User as UserIcon,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  getWorkspaceAccent,
  getWorkspaceMonogram,
} from "@/lib/workspace-utils";
import type { BoardSummary, WorkspaceSummary } from "@/types/kanban";

interface QuickSwitcherItem {
  id: string;
  group: "Boards" | "Workspaces" | "Navigation" | "Actions";
  title: string;
  subtitle?: string;
  badge?: string;
  keywords: string;
  icon: ReactNode;
  onSelect: () => void;
}

interface GlobalQuickSwitcherProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaces: WorkspaceSummary[];
  activeWorkspaceId?: string;
  boards: BoardSummary[];
  canCreateBoard: boolean;
  onCreateBoard: () => void;
  onCreateWorkspace: () => void;
  onJoinWorkspace: () => void;
}

export function GlobalQuickSwitcher({
  open,
  onOpenChange,
  workspaces,
  activeWorkspaceId,
  boards,
  canCreateBoard,
  onCreateBoard,
  onCreateWorkspace,
  onJoinWorkspace,
}: GlobalQuickSwitcherProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  function closeAndRun(fn: () => void) {
    onOpenChange(false);
    setQuery("");
    setSelectedIndex(0);
    fn();
  }

  const allItems = useMemo<QuickSwitcherItem[]>(() => {
    const items: QuickSwitcherItem[] = [];

    if (activeWorkspaceId) {
      for (const board of boards) {
        items.push({
          id: `board-${board.id}`,
          group: "Boards",
          title: board.title,
          subtitle: board.description ?? undefined,
          badge: `${board.taskCount} tasks`,
          keywords: `${board.title} ${board.description ?? ""} board`,
          icon: <FolderKanban className="size-4 text-muted-foreground" />,
          onSelect: () =>
            router.push(`/workspaces/${activeWorkspaceId}/boards/${board.id}`),
        });
      }
    }

    for (const ws of workspaces) {
      const accent = getWorkspaceAccent(ws.id);
      items.push({
        id: `ws-${ws.id}`,
        group: "Workspaces",
        title: ws.name,
        subtitle: `${ws.boardCount} ${ws.boardCount === 1 ? "board" : "boards"} · ${ws.memberCount} ${ws.memberCount === 1 ? "member" : "members"}`,
        badge: ws.role,
        keywords: `${ws.name} ${ws.role} workspace`,
        icon: (
          <span
            className={cn(
              "flex size-5 shrink-0 items-center justify-center rounded border text-[10px] font-semibold tracking-tight",
              accent.badgeClass
            )}
          >
            {getWorkspaceMonogram(ws.name)}
          </span>
        ),
        onSelect: () => router.push(`/workspaces/${ws.id}`),
      });
    }

    if (activeWorkspaceId) {
      items.push(
        {
          id: "nav-overview",
          group: "Navigation",
          title: "Workspace Overview",
          keywords: "overview home workspace",
          icon: <LayoutGrid className="size-4 text-muted-foreground" />,
          onSelect: () => router.push(`/workspaces/${activeWorkspaceId}`),
        },
        {
          id: "nav-members",
          group: "Navigation",
          title: "Workspace Members",
          keywords: "members team invite roles",
          icon: <Users className="size-4 text-muted-foreground" />,
          onSelect: () =>
            router.push(`/workspaces/${activeWorkspaceId}/members`),
        },
        {
          id: "nav-settings",
          group: "Navigation",
          title: "Workspace Settings",
          keywords: "settings workspace rename delete",
          icon: <Settings className="size-4 text-muted-foreground" />,
          onSelect: () =>
            router.push(`/workspaces/${activeWorkspaceId}/settings`),
        }
      );
    }

    items.push(
      {
        id: "nav-all-workspaces",
        group: "Navigation",
        title: "All Workspaces",
        keywords: "all workspaces home directory",
        icon: <LayoutGrid className="size-4 text-muted-foreground" />,
        onSelect: () => router.push("/workspaces"),
      },
      {
        id: "nav-settings-app",
        group: "Navigation",
        title: "Settings",
        subtitle: "Profile, appearance & preferences",
        keywords: "settings profile appearance preferences theme account",
        icon: <UserIcon className="size-4 text-muted-foreground" />,
        onSelect: () => router.push("/settings"),
      }
    );

    if (activeWorkspaceId && canCreateBoard) {
      items.push({
        id: "action-new-board",
        group: "Actions",
        title: "Create New Board",
        keywords: "new create board template",
        icon: <Plus className="size-4 text-muted-foreground" />,
        onSelect: onCreateBoard,
      });
    }

    items.push(
      {
        id: "action-new-ws",
        group: "Actions",
        title: "Create Workspace",
        keywords: "new create workspace",
        icon: <Plus className="size-4 text-muted-foreground" />,
        onSelect: onCreateWorkspace,
      },
      {
        id: "action-join-ws",
        group: "Actions",
        title: "Join Workspace",
        keywords: "join invite link code workspace",
        icon: <Link2 className="size-4 text-muted-foreground" />,
        onSelect: onJoinWorkspace,
      }
    );

    return items;
  }, [
    activeWorkspaceId,
    boards,
    canCreateBoard,
    onCreateBoard,
    onCreateWorkspace,
    onJoinWorkspace,
    router,
    workspaces,
  ]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [allItems, query]);

  const clampedIndex =
    filteredItems.length === 0
      ? 0
      : Math.min(selectedIndex, filteredItems.length - 1);

  const grouped = useMemo(() => {
    const groups: Array<{
      label: QuickSwitcherItem["group"];
      items: Array<QuickSwitcherItem & { flatIndex: number }>;
    }> = [];
    const order: QuickSwitcherItem["group"][] = [
      "Boards",
      "Workspaces",
      "Navigation",
      "Actions",
    ];

    let flatIndex = 0;
    for (const label of order) {
      const matching = filteredItems.filter((item) => item.group === label);
      if (matching.length > 0) {
        groups.push({
          label,
          items: matching.map((item) => ({
            ...item,
            flatIndex: flatIndex++,
          })),
        });
      }
    }
    return groups;
  }, [filteredItems]);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen);
        if (!nextOpen) {
          setQuery("");
          setSelectedIndex(0);
        }
      }}
    >
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="sr-only">
          <DialogTitle>Quick Switcher</DialogTitle>
          <DialogDescription>
            Jump to any workspace, board, or action.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center border-b border-border/70 px-3 pr-10">
          <Search className="mr-2 size-4 shrink-0 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex((prev) =>
                  filteredItems.length === 0
                    ? 0
                    : (prev + 1) % filteredItems.length
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex((prev) =>
                  filteredItems.length === 0
                    ? 0
                    : (prev - 1 + filteredItems.length) % filteredItems.length
                );
              } else if (e.key === "Enter") {
                e.preventDefault();
                const current = filteredItems[clampedIndex];
                if (current) {
                  closeAndRun(current.onSelect);
                }
              }
            }}
            placeholder="Jump to workspace, board, or action..."
            aria-label="Quick switcher search"
            autoFocus
            className="h-11 rounded-none border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0 dark:bg-transparent"
          />
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {grouped.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              No matching workspaces, boards, or actions.
            </div>
          ) : (
            <div className="space-y-3">
              {grouped.map((group) => (
                <div key={group.label} className="space-y-0.5">
                  <p className="px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    {group.label}
                  </p>
                  {group.items.map((item) => {
                    const isSelected = item.flatIndex === clampedIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setSelectedIndex(item.flatIndex)}
                        onClick={() => closeAndRun(item.onSelect)}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                          isSelected
                            ? "bg-accent text-accent-foreground"
                            : "text-foreground/90 hover:bg-accent/60"
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className="flex size-5 shrink-0 items-center justify-center">
                            {item.icon}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-medium">
                              {item.title}
                            </span>
                            {item.subtitle && (
                              <span className="block truncate text-[11px] text-muted-foreground">
                                {item.subtitle}
                              </span>
                            )}
                          </span>
                        </span>

                        <span className="flex shrink-0 items-center gap-2">
                          {item.badge && (
                            <Badge
                              variant="secondary"
                              className="h-4 px-1.5 text-[10px]"
                            >
                              {item.badge}
                            </Badge>
                          )}
                          {isSelected && (
                            <ArrowRight className="size-3.5 text-muted-foreground" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border/70 bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="rounded border border-border bg-background px-1 py-0.5 font-mono text-[10px]">
                ↑↓
              </kbd>{" "}
              navigate
            </span>
            <span>
              <kbd className="rounded border border-border bg-background px-1 py-0.5 font-mono text-[10px]">
                ↵
              </kbd>{" "}
              open
            </span>
          </div>
          <span>
            <kbd className="rounded border border-border bg-background px-1 py-0.5 font-mono text-[10px]">
              Esc
            </kbd>{" "}
            close
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
