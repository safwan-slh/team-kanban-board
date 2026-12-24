"use client";

import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  GripVertical,
  Loader2,
  Maximize2,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { TaskCard } from "@/components/kanban/task-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { ColumnWithTasks } from "@/types/kanban";

interface KanbanColumnProps {
  column: ColumnWithTasks;
  canManageColumns: boolean;
  isFiltered: boolean;
  isDragDisabled?: boolean;
  onSelectTask: (taskId: string) => void;
  onAddTask: (columnId: string, title: string) => Promise<void>;
  onOpenCreateTaskModal: (columnId: string, initialTitle?: string) => void;
  onRenameColumn: (columnId: string, title: string) => Promise<void>;
  onRequestDeleteColumn: (column: ColumnWithTasks) => void;
}

export function KanbanColumn({
  column,
  canManageColumns,
  isFiltered,
  isDragDisabled = isFiltered,
  onSelectTask,
  onAddTask,
  onOpenCreateTaskModal,
  onRenameColumn,
  onRequestDeleteColumn,
}: KanbanColumnProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `col:${column.id}`,
    data: {
      type: "column",
      column,
    },
    disabled: !canManageColumns || isDragDisabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const [addingTask, setAddingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [submittingTask, setSubmittingTask] = useState(false);

  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(column.title);

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    setSubmittingTask(true);
    try {
      await onAddTask(column.id, trimmed);
      setNewTaskTitle("");
      setAddingTask(false);
    } finally {
      setSubmittingTask(false);
    }
  }

  async function handleRenameSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed || trimmed === column.title) {
      setRenaming(false);
      setRenameValue(column.title);
      return;
    }
    await onRenameColumn(column.id, trimmed);
    setRenaming(false);
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex h-full max-h-full w-80 shrink-0 flex-col rounded-xl border border-border/80 bg-muted/35",
        isDragging && "opacity-40"
      )}
    >
      {/* Column Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {canManageColumns && !isDragDisabled && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              className="cursor-grab rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing"
              aria-label={`Reorder ${column.title} column`}
            >
              <GripVertical className="size-3.5" />
            </button>
          )}

          {renaming ? (
            <form onSubmit={handleRenameSubmit} className="flex-1">
              <Input
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={handleRenameSubmit}
                className="h-7 px-2 text-xs font-medium"
                autoFocus
              />
            </form>
          ) : (
            <h2 className="truncate text-sm font-medium">{column.title}</h2>
          )}

          <Badge
            variant="secondary"
            className="h-5 px-1.5 text-[11px] font-normal text-muted-foreground"
          >
            {column.tasks.length}
          </Badge>
        </div>

        {canManageColumns && !renaming && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Column actions"
                />
              }
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => {
                  setRenameValue(column.title);
                  setRenaming(true);
                }}
              >
                <Pencil className="mr-2 size-3.5" />
                Rename Column
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onClick={() => onRequestDeleteColumn(column)}
              >
                <Trash2 className="mr-2 size-3.5" />
                Delete Column
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Tasks List */}
      <div className="min-h-[80px] flex-1 space-y-2 overflow-y-auto px-2.5 pb-2">
        <SortableContext
          items={column.tasks.map((t) => `task:${t.id}`)}
          strategy={verticalListSortingStrategy}
        >
          {column.tasks.length === 0 ? (
            <div className="flex h-20 items-center justify-center rounded-lg border border-dashed border-border/70 text-xs text-muted-foreground">
              {isFiltered ? "No matching tasks" : "Drop tasks here"}
            </div>
          ) : (
            column.tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                disabled={isDragDisabled}
                onSelect={onSelectTask}
              />
            ))
          )}
        </SortableContext>
      </div>

      {/* Quick Add Task */}
      <div className="border-t border-border/50 p-2">
        {addingTask ? (
          <form onSubmit={handleCreateTask} className="space-y-2">
            <Input
              placeholder="Task title..."
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              disabled={submittingTask}
              className="h-8 bg-background text-sm"
              autoFocus
            />
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <Button
                  type="submit"
                  size="xs"
                  disabled={submittingTask || !newTaskTitle.trim()}
                >
                  {submittingTask ? (
                    <Loader2 className="mr-1 size-3 animate-spin" />
                  ) : null}
                  Add Task
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    setAddingTask(false);
                    setNewTaskTitle("");
                  }}
                >
                  <X className="size-3.5" />
                </Button>
              </div>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                title="Open full task form"
                aria-label="Open full task form"
                onClick={() => {
                  const draftTitle = newTaskTitle.trim();
                  setAddingTask(false);
                  setNewTaskTitle("");
                  onOpenCreateTaskModal(column.id, draftTitle);
                }}
              >
                <Maximize2 className="size-3.5 text-muted-foreground" />
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="flex-1 justify-start text-muted-foreground hover:text-foreground"
              onClick={() => setAddingTask(true)}
            >
              <Plus className="mr-1.5 size-4" />
              Add task
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title={`Create detailed task in ${column.title}`}
              aria-label={`Create detailed task in ${column.title}`}
              className="text-muted-foreground hover:text-foreground"
              onClick={() => onOpenCreateTaskModal(column.id)}
            >
              <Maximize2 className="size-3.5" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
