"use client";

import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Flag,
  MoreHorizontal,
  Trash2,
  UserCheck,
  UserMinus,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { TaskPriority, WorkspaceRole } from "@/generated/prisma/enums";
import { canCreateOrEditTask, canDeleteTask } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import type { TaskCardItem } from "@/types/kanban";

export interface TaskQuickActions {
  onChangePriority: (taskId: string, priority: TaskPriority) => void;
  onAssignToMe: (taskId: string, assign: boolean) => void;
  onDuplicateTask: (taskId: string) => void;
  onRequestDeleteTask: (task: TaskCardItem) => void;
}

interface TaskQuickMenuProps {
  task: TaskCardItem;
  currentUserId: string;
  currentUserRole: WorkspaceRole;
  actions: TaskQuickActions;
  className?: string;
}

const PRIORITY_OPTIONS: {
  value: TaskPriority;
  label: string;
  icon: typeof ArrowUp;
  iconClass: string;
}[] = [
  {
    value: "HIGH",
    label: "High",
    icon: ArrowUp,
    iconClass: "text-rose-500",
  },
  {
    value: "MEDIUM",
    label: "Medium",
    icon: ArrowRight,
    iconClass: "text-amber-500",
  },
  {
    value: "LOW",
    label: "Low",
    icon: ArrowDown,
    iconClass: "text-zinc-500",
  },
];

export function TaskQuickMenu({
  task,
  currentUserId,
  currentUserRole,
  actions,
  className,
}: TaskQuickMenuProps) {
  const [open, setOpen] = useState(false);

  const canEdit = canCreateOrEditTask(currentUserRole);
  const canDelete = canDeleteTask(
    currentUserRole,
    task.creatorId === currentUserId
  );

  if (!canEdit && !canDelete) {
    return null;
  }

  const isAssignedToMe = task.assigneeId === currentUserId;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={`Quick actions for ${task.title}`}
              className={cn(
                "size-6 text-muted-foreground hover:text-foreground",
                className,
                open && "!opacity-100 bg-muted text-foreground"
              )}
            />
          }
        >
          <MoreHorizontal className="size-3.5" />
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          className="w-44"
          onClick={(e) => e.stopPropagation()}
        >
          {canEdit && (
            <>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Flag className="size-3.5 text-muted-foreground" />
                  <span>Priority</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent
                  className="w-36"
                  onClick={(e) => e.stopPropagation()}
                >
                  {PRIORITY_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const isCurrent = task.priority === opt.value;
                    return (
                      <DropdownMenuItem
                        key={opt.value}
                        onClick={() => {
                          if (!isCurrent) {
                            actions.onChangePriority(task.id, opt.value);
                          }
                        }}
                      >
                        <Icon className={cn("size-3.5", opt.iconClass)} />
                        <span>{opt.label}</span>
                        {isCurrent && (
                          <Check className="ml-auto size-3.5 text-foreground" />
                        )}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              <DropdownMenuItem
                onClick={() => actions.onAssignToMe(task.id, !isAssignedToMe)}
              >
                {isAssignedToMe ? (
                  <>
                    <UserMinus className="size-3.5" />
                    <span>Unassign me</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="size-3.5" />
                    <span>Assign to me</span>
                  </>
                )}
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={() => actions.onDuplicateTask(task.id)}
              >
                <Copy className="size-3.5" />
                <span>Duplicate</span>
              </DropdownMenuItem>
            </>
          )}

          {canDelete && (
            <>
              {canEdit && <DropdownMenuSeparator />}
              <DropdownMenuItem
                variant="destructive"
                onClick={() => actions.onRequestDeleteTask(task)}
              >
                <Trash2 className="size-3.5" />
                <span>Delete</span>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
