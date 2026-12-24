"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AlignLeft, Calendar, MessageSquare } from "lucide-react";
import { LabelBadge } from "@/components/kanban/label-badge";
import { PriorityBadge } from "@/components/kanban/priority-badge";
import {
  TaskQuickMenu,
  type TaskQuickActions,
} from "@/components/kanban/task-quick-menu";
import { UserAvatar } from "@/components/user-avatar";
import type { WorkspaceRole } from "@/generated/prisma/enums";
import { formatDueDate, isOverdue } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TaskCardItem } from "@/types/kanban";

interface TaskCardProps {
  task: TaskCardItem;
  disabled?: boolean;
  isDoneColumn?: boolean;
  onSelect: (taskId: string) => void;
  isOverlay?: boolean;
  currentUserId?: string;
  currentUserRole?: WorkspaceRole;
  quickActions?: TaskQuickActions;
}

export function TaskCard({
  task,
  disabled = false,
  isDoneColumn = false,
  onSelect,
  isOverlay = false,
  currentUserId,
  currentUserRole,
  quickActions,
}: TaskCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `task:${task.id}`,
    data: {
      type: "task",
      task,
    },
    disabled: disabled || isOverlay,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const overdue = !isDoneColumn && isOverdue(task.dueDate);

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => {
        if (!isDragging) {
          onSelect(task.id);
        }
      }}
      className={cn(
        "group relative rounded-lg border border-border bg-card p-3 text-left shadow-xs transition-all select-none",
        disabled ? "cursor-pointer" : "cursor-grab active:cursor-grabbing",
        "hover:border-foreground/25 hover:shadow-sm",
        isDragging && "opacity-35",
        isOverlay && "rotate-1 shadow-lg ring-1 ring-foreground/15"
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <PriorityBadge priority={task.priority} />
        <div className="flex items-center gap-1">
          {task.dueDate && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium",
                overdue
                  ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                  : "text-muted-foreground"
              )}
            >
              <Calendar className="size-3" />
              {formatDueDate(task.dueDate)}
            </span>
          )}
          {!isOverlay && quickActions && currentUserId && currentUserRole && (
            <TaskQuickMenu
              task={task}
              currentUserId={currentUserId}
              currentUserRole={currentUserRole}
              actions={quickActions}
              className="transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            />
          )}
        </div>
      </div>

      <p
        title={task.title}
        className="line-clamp-3 break-words text-sm font-medium leading-snug text-card-foreground"
      >
        {task.title}
      </p>

      {task.labels.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {task.labels.map((label) => (
            <LabelBadge key={label.id} label={label} />
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
          {task.description ? (
            <span title="Has description" className="inline-flex items-center">
              <AlignLeft className="size-3.5" />
            </span>
          ) : null}
          {task._count.comments > 0 ? (
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="size-3.5" />
              {task._count.comments}
            </span>
          ) : null}
          {task.subtaskSummary.total > 0 ? (() => {
            const { completed, total } = task.subtaskSummary;
            const ratio = completed / total;
            const allDone = completed === total;
            const radius = 6;
            const circumference = 2 * Math.PI * radius;
            const dashOffset = circumference * (1 - ratio);
            return (
              <span
                title={`Checklist: ${completed}/${total} completed`}
                className={cn(
                  "inline-flex items-center gap-1.5 text-[11px] font-medium",
                  allDone
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-muted-foreground"
                )}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                  className="shrink-0 -rotate-90"
                >
                  <circle
                    cx="8"
                    cy="8"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="opacity-20"
                  />
                  <circle
                    cx="8"
                    cy="8"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    className="transition-[stroke-dashoffset] duration-300"
                  />
                </svg>
                <span>
                  {completed}/{total}
                </span>
              </span>
            );
          })() : null}
        </div>

        {task.assignee ? (
          <span title={`Assigned to ${task.assignee.name}`}>
            <UserAvatar
              name={task.assignee.name}
              image={task.assignee.image}
              size="sm"
            />
          </span>
        ) : (
          <span className="text-[11px] text-muted-foreground/60">
            Unassigned
          </span>
        )}
      </div>
    </div>
  );
}
