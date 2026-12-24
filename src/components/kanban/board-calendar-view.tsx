"use client";

import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";
import { useMemo, useState } from "react";
import { PriorityBadge } from "@/components/kanban/priority-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { UserAvatar } from "@/components/user-avatar";
import type { TaskPriority } from "@/generated/prisma/enums";
import {
  buildMonthCalendarGrid,
  groupTasksByDueDate,
} from "@/lib/board-calendar";
import { getLabelColor } from "@/lib/board-colors";
import { isOverdue } from "@/lib/format";
import type { FlattenedTaskItem } from "@/lib/task-sort";
import { cn } from "@/lib/utils";
import type { ColumnWithTasks } from "@/types/kanban";

interface BoardCalendarViewProps {
  items: FlattenedTaskItem[];
  columns: ColumnWithTasks[];
  doneColumnIds?: Set<string>;
  isFiltered: boolean;
  onSelectTask: (taskId: string) => void;
  onCreateTaskForDate: (dateKey: string) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MAX_VISIBLE_PER_DAY = 3;

function getPriorityDotClass(priority: TaskPriority): string {
  switch (priority) {
    case "HIGH":
      return "bg-rose-500";
    case "MEDIUM":
      return "bg-amber-500";
    case "LOW":
    default:
      return "bg-zinc-400";
  }
}

function getPriorityBorderClass(priority: TaskPriority): string {
  switch (priority) {
    case "HIGH":
      return "border-l-rose-500";
    case "MEDIUM":
      return "border-l-amber-500";
    case "LOW":
    default:
      return "border-l-zinc-400";
  }
}

export function BoardCalendarView({
  items,
  columns,
  doneColumnIds,
  isFiltered,
  onSelectTask,
  onCreateTaskForDate,
}: BoardCalendarViewProps) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [showUndated, setShowUndated] = useState(false);

  const cells = useMemo(
    () => buildMonthCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const { byDate, undated } = useMemo(
    () => groupTasksByDueDate(items),
    [items]
  );

  const monthLabel = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }, [viewYear, viewMonth]);

  const monthTaskCount = useMemo(() => {
    let count = 0;
    for (const cell of cells) {
      if (cell.isCurrentMonth) {
        count += byDate.get(cell.dateKey)?.length ?? 0;
      }
    }
    return count;
  }, [cells, byDate]);

  function handlePrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleToday() {
    const today = new Date();
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  }

  const canCreate = columns.length > 0;

  function renderTaskPill(item: FlattenedTaskItem) {
    const { task, columnId, columnTitle } = item;
    const isDone = doneColumnIds?.has(columnId) ?? false;
    const overdue = !isDone && isOverdue(task.dueDate);
    const primaryLabel = task.labels[0];
    const dotClass = primaryLabel
      ? getLabelColor(primaryLabel.color).dotClass
      : getPriorityDotClass(task.priority);

    return (
      <button
        key={task.id}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelectTask(task.id);
        }}
        title={`${task.title} · ${columnTitle} · ${task.priority}`}
        className={cn(
          "flex w-full items-center gap-1.5 rounded border border-border/80 border-l-2 bg-card px-1.5 py-1 text-left text-[11px] leading-tight shadow-2xs transition-colors hover:border-foreground/30 hover:bg-accent/50",
          getPriorityBorderClass(task.priority),
          overdue && "bg-rose-500/[0.06] text-rose-700 dark:text-rose-300",
          isDone && "opacity-70"
        )}
      >
        <span className={cn("size-1.5 shrink-0 rounded-full", dotClass)} />
        <span
          className={cn(
            "min-w-0 flex-1 truncate font-medium",
            isDone && "text-muted-foreground line-through"
          )}
        >
          {task.title}
        </span>
        {task.assignee && (
          <UserAvatar
            name={task.assignee.name}
            image={task.assignee.image}
            size="sm"
            className="size-4 shrink-0 text-[8px]"
          />
        )}
      </button>
    );
  }

  return (
    <div className="space-y-4">
      {/* Calendar Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-border bg-card p-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Previous month"
              onClick={handlePrevMonth}
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="h-6 px-2 text-xs"
              onClick={handleToday}
            >
              Today
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Next month"
              onClick={handleNextMonth}
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
          <h2 className="text-base font-semibold tracking-tight">
            {monthLabel}
          </h2>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>
            {monthTaskCount} scheduled{" "}
            {monthTaskCount === 1 ? "task" : "tasks"} this month
          </span>
          {canCreate && (
            <span className="hidden text-muted-foreground/70 sm:inline">
              · Click any date to add a task
            </span>
          )}
        </div>
      </div>

      {/* Month Grid */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="overflow-x-auto">
          <div className="min-w-[680px]">
            {/* Weekday headers */}
            <div className="grid grid-cols-7 border-b border-border bg-muted/40">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="px-2.5 py-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Day cells */}
            <div className="grid grid-cols-7 divide-x divide-y divide-border/70">
              {cells.map((cell) => {
                const dayTasks = byDate.get(cell.dateKey) ?? [];
                const visibleTasks = dayTasks.slice(0, MAX_VISIBLE_PER_DAY);
                const hiddenCount = dayTasks.length - visibleTasks.length;

                return (
                  <div
                    key={cell.dateKey}
                    onClick={() => {
                      if (canCreate) {
                        onCreateTaskForDate(cell.dateKey);
                      }
                    }}
                    className={cn(
                      "group flex min-h-[118px] flex-col p-1.5 transition-colors",
                      cell.isCurrentMonth
                        ? "bg-card hover:bg-muted/20"
                        : "bg-muted/20 text-muted-foreground/60 hover:bg-muted/35",
                      canCreate && "cursor-pointer"
                    )}
                  >
                    <div className="mb-1 flex items-center justify-between gap-1 px-0.5">
                      <span
                        className={cn(
                          "inline-flex size-6 items-center justify-center rounded-full text-xs font-medium",
                          cell.isToday
                            ? "bg-foreground text-background"
                            : cell.isCurrentMonth
                              ? "text-foreground"
                              : "text-muted-foreground/70"
                        )}
                      >
                        {cell.dayNumber}
                      </span>

                      {canCreate && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Create task for ${cell.dateKey}`}
                          title={`Add task due ${cell.dateKey}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onCreateTaskForDate(cell.dateKey);
                          }}
                          className="size-5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:text-foreground"
                        >
                          <Plus className="size-3" />
                        </Button>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col gap-1">
                      {visibleTasks.map((item) => renderTaskPill(item))}

                      {hiddenCount > 0 && (
                        <Popover>
                          <PopoverTrigger
                            render={
                              <button
                                type="button"
                                onClick={(e) => e.stopPropagation()}
                                className="rounded px-1.5 py-0.5 text-left text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                              />
                            }
                          >
                            +{hiddenCount} more
                          </PopoverTrigger>
                          <PopoverContent
                            align="start"
                            className="w-64 space-y-1.5 p-2.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-between px-0.5 pb-1">
                              <span className="text-xs font-medium">
                                {cell.dateKey}
                              </span>
                              <Badge variant="secondary" className="h-4.5 px-1.5 text-[10px]">
                                {dayTasks.length}
                              </Badge>
                            </div>
                            <div className="max-h-56 space-y-1 overflow-y-auto">
                              {dayTasks.map((item) => renderTaskPill(item))}
                            </div>
                          </PopoverContent>
                        </Popover>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Unscheduled Tasks Drawer / Strip */}
      {undated.length > 0 && (
        <div className="rounded-xl border border-border bg-card">
          <button
            type="button"
            aria-expanded={showUndated}
            onClick={() => setShowUndated((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-medium transition-colors hover:bg-muted/40"
          >
            <span className="inline-flex items-center gap-2">
              {showUndated ? (
                <ChevronDown className="size-3.5 text-muted-foreground" />
              ) : (
                <ChevronRight className="size-3.5 text-muted-foreground" />
              )}
              <CalendarIcon className="size-3.5 text-muted-foreground" />
              <span>Unscheduled tasks (no due date)</span>
              <Badge variant="secondary" className="h-4.5 px-1.5 text-[10px]">
                {undated.length}
              </Badge>
            </span>
            <span className="text-[11px] font-normal text-muted-foreground">
              {showUndated ? "Hide" : "Show"}
            </span>
          </button>

          {showUndated && (
            <div className="grid grid-cols-1 gap-2 border-t border-border p-3 sm:grid-cols-2 lg:grid-cols-3">
              {undated.map(({ task, columnTitle }) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onSelectTask(task.id)}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-left text-xs transition-colors hover:border-foreground/30 hover:bg-muted/30"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate font-medium text-foreground">
                      {task.title}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {columnTitle}
                    </p>
                  </div>
                  <PriorityBadge priority={task.priority} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {items.length === 0 && isFiltered && (
        <p className="text-center text-xs text-muted-foreground">
          No tasks match the current filters.
        </p>
      )}
    </div>
  );
}
