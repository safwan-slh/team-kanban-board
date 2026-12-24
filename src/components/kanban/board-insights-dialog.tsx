"use client";

import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  CheckSquare,
  Clock,
  Layers,
  Users,
  UserX,
} from "lucide-react";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { UserAvatar } from "@/components/user-avatar";
import type { TaskPriority } from "@/generated/prisma/enums";
import { computeBoardAnalytics } from "@/lib/board-analytics";
import { getBoardColor } from "@/lib/board-colors";
import { cn } from "@/lib/utils";
import type { ColumnWithTasks, WorkspaceMemberItem } from "@/types/kanban";

interface BoardInsightsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  boardTitle: string;
  columns: ColumnWithTasks[];
  members: WorkspaceMemberItem[];
}

const PRIORITY_BAR_CLASS: Record<TaskPriority, string> = {
  HIGH: "bg-rose-500",
  MEDIUM: "bg-amber-500",
  LOW: "bg-zinc-400",
};

const PRIORITY_TEXT_CLASS: Record<TaskPriority, string> = {
  HIGH: "text-rose-600 dark:text-rose-400",
  MEDIUM: "text-amber-600 dark:text-amber-400",
  LOW: "text-zinc-600 dark:text-zinc-400",
};

export function BoardInsightsDialog({
  open,
  onOpenChange,
  boardTitle,
  columns,
  members,
}: BoardInsightsDialogProps) {
  const analytics = useMemo(
    () => computeBoardAnalytics(columns, members),
    [columns, members]
  );

  const ringRadius = 20;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - analytics.completionRate / 100);

  const maxWorkload = Math.max(
    1,
    ...analytics.byAssignee.map((item) => item.total)
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="size-4" />
            Board Insights — {boardTitle}
          </DialogTitle>
          <DialogDescription>
            Live snapshot of completion progress, task distribution, overdue
            items, and team workload.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 pt-1">
          {/* Top KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {/* Completion Rate */}
            <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/25 p-3">
              <svg
                width="48"
                height="48"
                viewBox="0 0 48 48"
                aria-hidden="true"
                className="shrink-0 -rotate-90"
              >
                <circle
                  cx="24"
                  cy="24"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  className="text-muted"
                />
                <circle
                  cx="24"
                  cy="24"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="text-emerald-500 transition-[stroke-dashoffset] duration-300"
                />
              </svg>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground">Completed</p>
                <p className="text-lg font-semibold leading-tight">
                  {analytics.completionRate}%
                </p>
                <p className="truncate text-[10px] text-muted-foreground">
                  {analytics.completedTasks}/{analytics.totalTasks} tasks
                </p>
              </div>
            </div>

            {/* Total Tasks */}
            <div className="flex flex-col justify-between rounded-xl border border-border bg-muted/25 p-3">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-[11px]">Total Tasks</span>
                <Layers className="size-3.5" />
              </div>
              <div>
                <p className="text-xl font-semibold leading-tight">
                  {analytics.totalTasks}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  across {columns.length}{" "}
                  {columns.length === 1 ? "column" : "columns"}
                </p>
              </div>
            </div>

            {/* Overdue */}
            <div
              className={cn(
                "flex flex-col justify-between rounded-xl border p-3",
                analytics.overdueCount > 0
                  ? "border-rose-500/35 bg-rose-500/[0.06]"
                  : "border-border bg-muted/25"
              )}
            >
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-[11px]">Overdue</span>
                <Clock
                  className={cn(
                    "size-3.5",
                    analytics.overdueCount > 0 && "text-rose-500"
                  )}
                />
              </div>
              <div>
                <p
                  className={cn(
                    "text-xl font-semibold leading-tight",
                    analytics.overdueCount > 0 &&
                      "text-rose-600 dark:text-rose-400"
                  )}
                >
                  {analytics.overdueCount}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {analytics.dueSoonCount} due within 3d
                </p>
              </div>
            </div>

            {/* Subtask Progress */}
            <div className="flex flex-col justify-between rounded-xl border border-border bg-muted/25 p-3">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-[11px]">Subtasks</span>
                <CheckSquare className="size-3.5" />
              </div>
              <div>
                <p className="text-xl font-semibold leading-tight">
                  {analytics.subtaskStats.total > 0
                    ? `${analytics.subtaskStats.rate}%`
                    : "—"}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {analytics.subtaskStats.total > 0
                    ? `${analytics.subtaskStats.completed}/${analytics.subtaskStats.total} checked`
                    : "No subtasks yet"}
                </p>
              </div>
            </div>
          </div>

          {/* Breakdown: By Column & By Priority */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* By Column */}
            <div className="space-y-3 rounded-xl border border-border p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Tasks by Column
                </h3>
                {analytics.doneColumnTitles.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="size-3" />
                    Done: {analytics.doneColumnTitles.join(", ")}
                  </span>
                )}
              </div>

              {analytics.byColumn.length === 0 ? (
                <p className="text-xs text-muted-foreground">No columns yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {analytics.byColumn.map((col) => {
                    const colorCfg = getBoardColor(col.color);
                    return (
                      <div key={col.columnId} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span
                              className={cn(
                                "size-2 shrink-0 rounded-full",
                                colorCfg
                                  ? colorCfg.dotClass
                                  : col.isDoneColumn
                                    ? "bg-emerald-500"
                                    : "bg-foreground/40"
                              )}
                            />
                            <span className="truncate font-medium">
                              {col.title}
                            </span>
                            {col.isOverWip && (
                              <Badge
                                variant="outline"
                                className="h-4 gap-0.5 border-rose-500/40 bg-rose-500/10 px-1 text-[9px] text-rose-600 dark:text-rose-400"
                              >
                                <AlertTriangle className="size-2.5" />
                                WIP {col.count}/{col.wipLimit}
                              </Badge>
                            )}
                          </span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">
                            {col.count}{" "}
                            <span className="text-[10px]">
                              ({col.percentage}%)
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all duration-300",
                              colorCfg
                                ? colorCfg.barClass
                                : col.isDoneColumn
                                  ? "bg-emerald-500"
                                  : "bg-foreground/70"
                            )}
                            style={{ width: `${col.percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* By Priority */}
            <div className="space-y-3 rounded-xl border border-border p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Tasks by Priority
              </h3>
              <div className="space-y-3">
                {analytics.byPriority.map((item) => (
                  <div key={item.priority} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={cn(
                          "font-medium",
                          PRIORITY_TEXT_CLASS[item.priority]
                        )}
                      >
                        {item.label}
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {item.count}{" "}
                        <span className="text-[10px]">
                          ({item.percentage}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-300",
                          PRIORITY_BAR_CLASS[item.priority]
                        )}
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Team Workload Breakdown */}
          <div className="space-y-3 rounded-xl border border-border p-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Users className="size-3.5" />
                Team Workload
              </h3>
              <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  Done
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-foreground/70" />
                  Active
                </span>
              </div>
            </div>

            {analytics.byAssignee.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No workspace members or tasks yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {analytics.byAssignee.map((person) => {
                  const donePct = (person.completed / maxWorkload) * 100;
                  const activePct = (person.active / maxWorkload) * 100;
                  return (
                    <div
                      key={person.userId ?? "__unassigned__"}
                      className="grid grid-cols-[minmax(120px,1fr)_minmax(100px,1.4fr)_auto] items-center gap-3 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {person.userId ? (
                          <UserAvatar
                            name={person.name}
                            image={person.image}
                            size="sm"
                          />
                        ) : (
                          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                            <UserX className="size-3.5" />
                          </span>
                        )}
                        <span className="truncate font-medium">
                          {person.name}
                        </span>
                      </div>

                      <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                        {person.completed > 0 && (
                          <div
                            className="h-full bg-emerald-500 transition-all duration-300"
                            style={{ width: `${donePct}%` }}
                            title={`${person.completed} done`}
                          />
                        )}
                        {person.active > 0 && (
                          <div
                            className="h-full bg-foreground/70 transition-all duration-300"
                            style={{ width: `${activePct}%` }}
                            title={`${person.active} active`}
                          />
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-1.5 tabular-nums">
                        {person.overdue > 0 && (
                          <Badge
                            variant="outline"
                            className="h-4.5 border-rose-500/40 bg-rose-500/10 px-1.5 text-[10px] text-rose-600 dark:text-rose-400"
                          >
                            {person.overdue} overdue
                          </Badge>
                        )}
                        <span className="min-w-14 text-right text-muted-foreground">
                          <strong className="font-medium text-foreground">
                            {person.total}
                          </strong>{" "}
                          {person.total === 1 ? "task" : "tasks"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
