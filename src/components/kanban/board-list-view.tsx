"use client";

import {
  AlignLeft,
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  MessageSquare,
  Plus,
  UserX,
} from "lucide-react";
import { useMemo, useState } from "react";
import { LabelBadge } from "@/components/kanban/label-badge";
import { PriorityBadge } from "@/components/kanban/priority-badge";
import {
  TaskQuickMenu,
  type TaskQuickActions,
} from "@/components/kanban/task-quick-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UserAvatar } from "@/components/user-avatar";
import type { WorkspaceRole } from "@/generated/prisma/enums";
import { getBoardColor } from "@/lib/board-colors";
import { formatDueDate, isOverdue } from "@/lib/format";
import {
  groupFlattenedTasks,
  type FlattenedTaskItem,
  type ListGroupByOption,
} from "@/lib/task-sort";
import { cn } from "@/lib/utils";
import type { ColumnWithTasks } from "@/types/kanban";

interface BoardListViewProps {
  items: FlattenedTaskItem[];
  columns: ColumnWithTasks[];
  doneColumnIds?: Set<string>;
  currentUserId: string;
  currentUserRole: WorkspaceRole;
  isFiltered: boolean;
  groupBy?: ListGroupByOption;
  quickActions: TaskQuickActions;
  onSelectTask: (taskId: string) => void;
  onMoveTaskColumn: (taskId: string, targetColumnId: string) => void;
  onOpenNewTask: () => void;
}

export function BoardListView({
  items,
  columns,
  doneColumnIds,
  currentUserId,
  currentUserRole,
  isFiltered,
  groupBy = "none",
  quickActions,
  onSelectTask,
  onMoveTaskColumn,
  onOpenNewTask,
}: BoardListViewProps) {
  const [collapsedKeys, setCollapsedKeys] = useState<Record<string, boolean>>(
    {}
  );

  const groups = useMemo(
    () => groupFlattenedTasks(items, groupBy, columns),
    [items, groupBy, columns]
  );

  const isGrouped = groupBy !== "none";

  function toggleGroup(key: string) {
    setCollapsedKeys((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }

  const allCollapsed =
    isGrouped &&
    groups.length > 0 &&
    groups.every((g) => Boolean(collapsedKeys[g.key]));

  function toggleAllGroups() {
    if (allCollapsed) {
      setCollapsedKeys({});
    } else {
      const next: Record<string, boolean> = {};
      for (const g of groups) {
        next[g.key] = true;
      }
      setCollapsedKeys(next);
    }
  }

  if (items.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center">
        <p className="text-sm font-medium">
          {isFiltered ? "No matching tasks" : "No tasks on this board yet"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {isFiltered
            ? "Try adjusting your search or filter criteria."
            : "Create your first task to start tracking work."}
        </p>
        {!isFiltered && columns.length > 0 && (
          <Button size="sm" className="mt-4" onClick={onOpenNewTask}>
            <Plus className="mr-1.5 size-3.5" />
            New Task
          </Button>
        )}
      </div>
    );
  }

  function renderTaskRow({ task, columnId, columnTitle }: FlattenedTaskItem) {
    const overdue = !doneColumnIds?.has(columnId) && isOverdue(task.dueDate);
    const colObj = columns.find((c) => c.id === columnId);
    const colColor = getBoardColor(colObj?.color);

    return (
      <tr
        key={task.id}
        onClick={() => onSelectTask(task.id)}
        className="group cursor-pointer transition-colors hover:bg-muted/35"
      >
        <td className="px-4 py-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="font-medium text-card-foreground group-hover:text-foreground">
                {task.title}
              </span>
              <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                {task.description ? (
                  <span
                    title="Has description"
                    className="inline-flex items-center"
                  >
                    <AlignLeft className="size-3.5" />
                  </span>
                ) : null}
                {task._count.comments > 0 ? (
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="size-3.5" />
                    {task._count.comments}
                  </span>
                ) : null}
                {task.subtaskSummary.total > 0
                  ? (() => {
                      const { completed, total } = task.subtaskSummary;
                      const pct = Math.round((completed / total) * 100);
                      const allDone = completed === total;
                      return (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5",
                            allDone &&
                              "font-medium text-emerald-600 dark:text-emerald-400"
                          )}
                          title={`Checklist: ${completed}/${total} completed`}
                        >
                          <CheckSquare className="size-3.5" />
                          <span>
                            {completed}/{total}
                          </span>
                          <span className="hidden h-1.5 w-10 overflow-hidden rounded-full bg-muted sm:inline-block">
                            <span
                              className={cn(
                                "block h-full rounded-full",
                                allDone
                                  ? "bg-emerald-500"
                                  : "bg-foreground/70"
                              )}
                              style={{ width: `${pct}%` }}
                            />
                          </span>
                        </span>
                      );
                    })()
                  : null}
              </div>
            </div>
            {task.labels.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {task.labels.map((label) => (
                  <LabelBadge key={label.id} label={label} />
                ))}
              </div>
            )}
          </div>
        </td>

        <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
          <Select
            value={columnId}
            onValueChange={(nextColId) => {
              if (nextColId && nextColId !== columnId) {
                onMoveTaskColumn(task.id, nextColId);
              }
            }}
          >
            <SelectTrigger
              size="sm"
              className="h-7 w-full max-w-[160px] bg-background text-xs"
              aria-label={`Change status for ${task.title}`}
            >
              <SelectValue>
                <span className="inline-flex items-center gap-1.5 truncate">
                  {colColor && (
                    <span
                      className={cn(
                        "size-2 shrink-0 rounded-full",
                        colColor.dotClass
                      )}
                    />
                  )}
                  <span className="truncate">{columnTitle}</span>
                </span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {columns.map((col) => (
                <SelectItem key={col.id} value={col.id}>
                  {col.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </td>

        <td className="px-4 py-3">
          <PriorityBadge priority={task.priority} />
        </td>

        <td className="px-4 py-3">
          {task.assignee ? (
            <div className="flex items-center gap-2">
              <UserAvatar
                name={task.assignee.name}
                image={task.assignee.image}
                size="sm"
              />
              <span className="truncate text-xs text-foreground">
                {task.assignee.name}
              </span>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground/70">Unassigned</span>
          )}
        </td>

        <td className="px-4 py-3">
          {task.dueDate ? (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium",
                overdue
                  ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                  : "text-muted-foreground"
              )}
            >
              <Calendar className="size-3" />
              {formatDueDate(task.dueDate)}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground/60">—</span>
          )}
        </td>

        <td
          className="px-2 py-2.5 text-right"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="inline-flex justify-end">
            <TaskQuickMenu
              task={task}
              currentUserId={currentUserId}
              currentUserRole={currentUserRole}
              actions={quickActions}
              className="transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            />
          </div>
        </td>
      </tr>
    );
  }

  return (
    <div className="space-y-2.5">
      {isGrouped && groups.length > 1 && (
        <div className="flex items-center justify-between px-1">
          <span className="text-xs text-muted-foreground">
            {groups.length} groups · {items.length}{" "}
            {items.length === 1 ? "task" : "tasks"}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
            onClick={toggleAllGroups}
          >
            {allCollapsed ? "Expand all" : "Collapse all"}
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2.5">Task</th>
                <th className="w-44 px-4 py-2.5">Status</th>
                <th className="w-32 px-4 py-2.5">Priority</th>
                <th className="w-48 px-4 py-2.5">Assignee</th>
                <th className="w-36 px-4 py-2.5">Due Date</th>
                <th className="w-12 px-2 py-2.5 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>

            {!isGrouped ? (
              <tbody className="divide-y divide-border/70">
                {items.map((item) => renderTaskRow(item))}
              </tbody>
            ) : (
              groups.map((group) => {
                const isCollapsed = Boolean(collapsedKeys[group.key]);
                const colorCfg = getBoardColor(group.color);
                return (
                  <tbody
                    key={group.key}
                    className="divide-y divide-border/70 border-t border-border first:border-t-0"
                  >
                    <tr className="bg-muted/30">
                      <td colSpan={6} className="p-0">
                        <button
                          type="button"
                          aria-expanded={!isCollapsed}
                          onClick={() => toggleGroup(group.key)}
                          className="flex w-full items-center gap-2 px-4 py-2 text-left text-xs font-medium transition-colors hover:bg-muted/60"
                        >
                          {isCollapsed ? (
                            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                          ) : (
                            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                          )}

                          {groupBy === "status" && (
                            <>
                              {colorCfg && (
                                <span
                                  className={cn(
                                    "size-2 shrink-0 rounded-full",
                                    colorCfg.dotClass
                                  )}
                                />
                              )}
                              <span className="text-foreground">
                                {group.label}
                              </span>
                            </>
                          )}

                          {groupBy === "priority" && group.priority && (
                            <PriorityBadge priority={group.priority} />
                          )}

                          {groupBy === "assignee" && (
                            <span className="inline-flex items-center gap-2">
                              {group.assignee ? (
                                <UserAvatar
                                  name={group.assignee.name}
                                  image={group.assignee.image}
                                  size="sm"
                                />
                              ) : (
                                <UserX className="size-3.5 text-muted-foreground" />
                              )}
                              <span className="text-foreground">
                                {group.label}
                              </span>
                            </span>
                          )}

                          <Badge
                            variant="secondary"
                            className="ml-1 h-4.5 px-1.5 text-[10px] font-normal text-muted-foreground"
                          >
                            {group.items.length}
                          </Badge>
                        </button>
                      </td>
                    </tr>
                    {!isCollapsed &&
                      group.items.map((item) => renderTaskRow(item))}
                  </tbody>
                );
              })
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
