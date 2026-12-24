"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BarChart3,
  CalendarDays,
  Check,
  FolderKanban,
  Kanban,
  Keyboard,
  List,
  Monitor,
  Moon,
  Plus,
  Search,
  Sun,
  Tag,
  UserCheck,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { UserAvatar } from "@/components/user-avatar";
import type { TaskPriority } from "@/generated/prisma/enums";
import {
  getNextCommandIndex,
  matchesCommandQuery,
} from "@/lib/command-palette";
import type { BoardViewMode } from "@/lib/task-sort";
import { cn } from "@/lib/utils";
import type {
  BoardSummary,
  ColumnWithTasks,
  TaskCardItem,
} from "@/types/kanban";

interface CommandPaletteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  currentBoardId: string;
  columns: ColumnWithTasks[];
  viewMode: BoardViewMode;
  isMyTasksActive: boolean;
  onSelectTask: (taskId: string) => void;
  onNewTask: () => void;
  onSetViewMode: (mode: BoardViewMode) => void;
  onToggleMyTasks: () => void;
  onOpenActivity: () => void;
  onOpenInsights: () => void;
  onOpenLabels: () => void;
  onOpenShortcuts: () => void;
}

interface PaletteEntry {
  id: string;
  section: "Tasks" | "Actions" | "Switch Board" | "Theme";
  label: string;
  subtitle?: string;
  shortcut?: string;
  icon: ReactNode;
  trailing?: ReactNode;
  onSelect: () => void;
}

function PriorityIcon({ priority }: { priority: TaskPriority }) {
  if (priority === "HIGH") {
    return <ArrowUp className="size-3.5 shrink-0 text-rose-500" />;
  }
  if (priority === "MEDIUM") {
    return <ArrowRight className="size-3.5 shrink-0 text-amber-500" />;
  }
  return <ArrowDown className="size-3.5 shrink-0 text-zinc-500" />;
}

export function CommandPaletteDialog({
  open,
  onOpenChange,
  workspaceId,
  currentBoardId,
  columns,
  viewMode,
  isMyTasksActive,
  onSelectTask,
  onNewTask,
  onSetViewMode,
  onToggleMyTasks,
  onOpenActivity,
  onOpenInsights,
  onOpenLabels,
  onOpenShortcuts,
}: CommandPaletteDialogProps) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const boardsQuery = useQuery<{ boards: BoardSummary[] }>({
    queryKey: ["workspace-boards", workspaceId],
    queryFn: async () => {
      const res = await fetch(`/api/workspaces/${workspaceId}/boards`);
      if (!res.ok) throw new Error("Failed to load boards");
      return res.json();
    },
    enabled: open && Boolean(workspaceId),
  });

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const items: PaletteEntry[] = [];
    const trimmedQuery = query.trim();

    // 1. Tasks across all columns
    const allTasks: Array<{ task: TaskCardItem; columnTitle: string }> = [];
    for (const col of columns) {
      for (const task of col.tasks) {
        allTasks.push({ task, columnTitle: col.title });
      }
    }

    const matchingTasks = allTasks.filter(({ task, columnTitle }) =>
      matchesCommandQuery(trimmedQuery, [
        task.title,
        task.description,
        columnTitle,
        task.priority,
        task.assignee?.name,
        ...task.labels.map((l) => l.name),
      ])
    );

    const visibleTasks = trimmedQuery
      ? matchingTasks.slice(0, 12)
      : matchingTasks.slice(0, 6);

    for (const { task, columnTitle } of visibleTasks) {
      items.push({
        id: `task:${task.id}`,
        section: "Tasks",
        label: task.title,
        subtitle: columnTitle,
        icon: <PriorityIcon priority={task.priority} />,
        trailing: (
          <div className="flex items-center gap-2">
            <Badge
              variant="secondary"
              className="h-5 max-w-[110px] truncate px-1.5 text-[10px] font-normal"
            >
              {columnTitle}
            </Badge>
            {task.assignee && (
              <UserAvatar
                name={task.assignee.name}
                image={task.assignee.image}
                size="sm"
              />
            )}
          </div>
        ),
        onSelect: () => {
          onOpenChange(false);
          onSelectTask(task.id);
        },
      });
    }

    // 2. Quick Actions
    const actionCandidates: Array<PaletteEntry & { keywords: string[] }> = [
      {
        id: "action:new-task",
        section: "Actions",
        label: "Create New Task",
        shortcut: "C",
        keywords: ["create", "add", "new", "task", "issue", "card"],
        icon: <Plus className="size-3.5 text-muted-foreground" />,
        onSelect: () => {
          onOpenChange(false);
          onNewTask();
        },
      },
      {
        id: "action:my-tasks",
        section: "Actions",
        label: isMyTasksActive
          ? "Show All Tasks (Clear My Tasks)"
          : "Filter: My Tasks Only",
        keywords: ["my tasks", "assigned", "filter", "me"],
        icon: <UserCheck className="size-3.5 text-muted-foreground" />,
        trailing: isMyTasksActive ? (
          <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
            Active
          </Badge>
        ) : undefined,
        onSelect: () => {
          onOpenChange(false);
          onToggleMyTasks();
        },
      },
      {
        id: "action:view-board",
        section: "Actions",
        label: "Switch to Board View",
        shortcut: "1",
        keywords: ["board", "kanban", "columns", "view"],
        icon: <Kanban className="size-3.5 text-muted-foreground" />,
        trailing:
          viewMode === "board" ? (
            <Check className="size-3.5 text-foreground" />
          ) : undefined,
        onSelect: () => {
          onOpenChange(false);
          onSetViewMode("board");
        },
      },
      {
        id: "action:view-list",
        section: "Actions",
        label: "Switch to List View",
        shortcut: "2",
        keywords: ["list", "table", "group", "view"],
        icon: <List className="size-3.5 text-muted-foreground" />,
        trailing:
          viewMode === "list" ? (
            <Check className="size-3.5 text-foreground" />
          ) : undefined,
        onSelect: () => {
          onOpenChange(false);
          onSetViewMode("list");
        },
      },
      {
        id: "action:view-calendar",
        section: "Actions",
        label: "Switch to Calendar View",
        shortcut: "3",
        keywords: ["calendar", "month", "schedule", "due date", "view"],
        icon: <CalendarDays className="size-3.5 text-muted-foreground" />,
        trailing:
          viewMode === "calendar" ? (
            <Check className="size-3.5 text-foreground" />
          ) : undefined,
        onSelect: () => {
          onOpenChange(false);
          onSetViewMode("calendar");
        },
      },
      {
        id: "action:insights",
        section: "Actions",
        label: "Open Board Insights",
        keywords: [
          "insights",
          "analytics",
          "summary",
          "stats",
          "workload",
          "overdue",
          "progress",
        ],
        icon: <BarChart3 className="size-3.5 text-muted-foreground" />,
        onSelect: () => {
          onOpenChange(false);
          onOpenInsights();
        },
      },
      {
        id: "action:labels",
        section: "Actions",
        label: "Manage Board Labels",
        keywords: ["labels", "tags", "colors"],
        icon: <Tag className="size-3.5 text-muted-foreground" />,
        onSelect: () => {
          onOpenChange(false);
          onOpenLabels();
        },
      },
      {
        id: "action:activity",
        section: "Actions",
        label: "Open Board Activity",
        keywords: ["activity", "history", "log", "feed"],
        icon: <Activity className="size-3.5 text-muted-foreground" />,
        onSelect: () => {
          onOpenChange(false);
          onOpenActivity();
        },
      },
      {
        id: "action:shortcuts",
        section: "Actions",
        label: "View Keyboard Shortcuts",
        shortcut: "?",
        keywords: ["shortcuts", "keyboard", "help", "hotkeys"],
        icon: <Keyboard className="size-3.5 text-muted-foreground" />,
        onSelect: () => {
          onOpenChange(false);
          onOpenShortcuts();
        },
      },
    ];

    for (const action of actionCandidates) {
      if (
        matchesCommandQuery(trimmedQuery, [action.label, ...action.keywords])
      ) {
        items.push(action);
      }
    }

    // 3. Switch Boards in Workspace
    const workspaceBoards = boardsQuery.data?.boards ?? [];
    for (const board of workspaceBoards) {
      if (
        matchesCommandQuery(trimmedQuery, [
          board.title,
          board.description,
          "board",
          "switch",
        ])
      ) {
        const isCurrent = board.id === currentBoardId;
        items.push({
          id: `board:${board.id}`,
          section: "Switch Board",
          label: board.title,
          icon: <FolderKanban className="size-3.5 text-muted-foreground" />,
          trailing: isCurrent ? (
            <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
              Current
            </Badge>
          ) : (
            <span className="text-[11px] text-muted-foreground">
              {board.taskCount} tasks
            </span>
          ),
          onSelect: () => {
            onOpenChange(false);
            if (!isCurrent) {
              router.push(`/workspaces/${workspaceId}/boards/${board.id}`);
            }
          },
        });
      }
    }

    // 4. Theme / Appearance
    const themeCandidates: Array<{
      value: "light" | "dark" | "system";
      label: string;
      icon: ReactNode;
      keywords: string[];
    }> = [
      {
        value: "light",
        label: "Switch to Light Theme",
        icon: <Sun className="size-3.5 text-muted-foreground" />,
        keywords: ["theme", "light", "appearance", "day", "mode"],
      },
      {
        value: "dark",
        label: "Switch to Dark Theme",
        icon: <Moon className="size-3.5 text-muted-foreground" />,
        keywords: ["theme", "dark", "appearance", "night", "mode"],
      },
      {
        value: "system",
        label: "Use System Theme",
        icon: <Monitor className="size-3.5 text-muted-foreground" />,
        keywords: ["theme", "system", "auto", "appearance", "mode"],
      },
    ];

    for (const opt of themeCandidates) {
      if (matchesCommandQuery(trimmedQuery, [opt.label, ...opt.keywords])) {
        items.push({
          id: `theme:${opt.value}`,
          section: "Theme",
          label: opt.label,
          icon: opt.icon,
          trailing:
            theme === opt.value ? (
              <Check className="size-3.5 text-foreground" />
            ) : undefined,
          onSelect: () => {
            setTheme(opt.value);
            onOpenChange(false);
          },
        });
      }
    }

    return items;
  }, [
    query,
    columns,
    boardsQuery.data?.boards,
    currentBoardId,
    workspaceId,
    viewMode,
    isMyTasksActive,
    theme,
    setTheme,
    router,
    onOpenChange,
    onSelectTask,
    onNewTask,
    onSetViewMode,
    onToggleMyTasks,
    onOpenActivity,
    onOpenInsights,
    onOpenLabels,
    onOpenShortcuts,
  ]);

  const safeActiveIndex =
    entries.length === 0 ? 0 : Math.min(activeIndex, entries.length - 1);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector<HTMLElement>(
      `[data-palette-index="${safeActiveIndex}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [safeActiveIndex]);

  const sections = useMemo(() => {
    const ordered: Array<{
      title: PaletteEntry["section"];
      items: Array<{ entry: PaletteEntry; flatIndex: number }>;
    }> = [];
    const sectionMap = new Map<
      PaletteEntry["section"],
      Array<{ entry: PaletteEntry; flatIndex: number }>
    >();

    entries.forEach((entry, flatIndex) => {
      let bucket = sectionMap.get(entry.section);
      if (!bucket) {
        bucket = [];
        sectionMap.set(entry.section, bucket);
        ordered.push({ title: entry.section, items: bucket });
      }
      bucket.push({ entry, flatIndex });
    });

    return ordered;
  }, [entries]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => getNextCommandIndex(prev, 1, entries.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => getNextCommandIndex(prev, -1, entries.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const current = entries[safeActiveIndex];
      if (current) {
        current.onSelect();
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-[20%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <DialogTitle className="sr-only">Command Palette</DialogTitle>
        <DialogDescription className="sr-only">
          Search tasks, switch boards, run quick actions, or change theme.
        </DialogDescription>

        {/* Search Input */}
        <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search tasks, switch boards, or run a command..."
            aria-label="Command palette search"
            autoFocus
            className="h-7 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            Esc
          </kbd>
        </div>

        {/* Results List */}
        <div
          ref={listRef}
          role="listbox"
          aria-label="Command results"
          className="max-h-[360px] overflow-y-auto p-1.5"
        >
          {entries.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              No matching tasks, boards, or commands for &quot;{query}&quot;
            </div>
          ) : (
            sections.map((section) => (
              <div key={section.title} className="mb-1.5 last:mb-0">
                <p className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  {section.title}
                </p>
                <div className="space-y-0.5">
                  {section.items.map(({ entry, flatIndex }) => {
                    const isActive = flatIndex === safeActiveIndex;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        data-palette-index={flatIndex}
                        onMouseEnter={() => setActiveIndex(flatIndex)}
                        onClick={() => entry.onSelect()}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors",
                          isActive
                            ? "bg-accent text-accent-foreground"
                            : "text-foreground hover:bg-accent/60"
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          {entry.icon}
                          <span className="truncate font-medium">
                            {entry.label}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          {entry.trailing}
                          {entry.shortcut && (
                            <kbd className="inline-flex min-w-5 items-center justify-center rounded border border-border bg-muted px-1 py-0.5 font-mono text-[10px] text-muted-foreground">
                              {entry.shortcut}
                            </kbd>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between border-t border-border bg-muted/35 px-3.5 py-2 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-border bg-background px-1 font-mono text-[10px]">
                ↑↓
              </kbd>
              Navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-border bg-background px-1 font-mono text-[10px]">
                ↵
              </kbd>
              Select
            </span>
          </div>
          <span>⌘K / Ctrl+K</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
