"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Calendar, Check, Loader2, Tag, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { TaskPriority } from "@/generated/prisma/enums";
import { getLabelColor } from "@/lib/board-colors";
import { cn } from "@/lib/utils";
import type {
  BoardLabelItem,
  ColumnWithTasks,
  WorkspaceMemberItem,
} from "@/types/kanban";

interface CreateTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  boardId: string;
  workspaceId: string;
  columns: ColumnWithTasks[];
  members: WorkspaceMemberItem[];
  labels: BoardLabelItem[];
  defaultColumnId?: string | null;
  initialTitle?: string;
  initialDueDate?: string;
}

export function CreateTaskDialog({
  open,
  onOpenChange,
  boardId,
  workspaceId,
  columns,
  members,
  labels,
  defaultColumnId,
  initialTitle = "",
  initialDueDate = "",
}: CreateTaskDialogProps) {
  const queryClient = useQueryClient();

  const resolvedDefaultColId =
    (defaultColumnId && columns.some((c) => c.id === defaultColumnId)
      ? defaultColumnId
      : columns[0]?.id) ?? "";

  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState("");
  const [columnId, setColumnId] = useState(resolvedDefaultColId);
  const [priority, setPriority] = useState<TaskPriority>("MEDIUM");
  const [assigneeId, setAssigneeId] = useState<string>("UNASSIGNED");
  const [dueDate, setDueDate] = useState(initialDueDate);
  const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([]);

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTitle(initialTitle);
      setDescription("");
      setColumnId(
        (defaultColumnId && columns.some((c) => c.id === defaultColumnId)
          ? defaultColumnId
          : columns[0]?.id) ?? ""
      );
      setPriority("MEDIUM");
      setAssigneeId("UNASSIGNED");
      setDueDate(initialDueDate);
      setSelectedLabelIds([]);
    }
  }, [open, defaultColumnId, initialTitle, initialDueDate, columns]);

  function toggleLabel(labelId: string) {
    setSelectedLabelIds((prev) =>
      prev.includes(labelId)
        ? prev.filter((id) => id !== labelId)
        : [...prev, labelId]
    );
  }

  const createTaskMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/boards/${boardId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          columnId,
          title: title.trim(),
          description: description.trim() || undefined,
          priority,
          assigneeId: assigneeId === "UNASSIGNED" ? null : assigneeId,
          dueDate: dueDate
            ? new Date(`${dueDate}T12:00:00.000Z`).toISOString()
            : null,
          labelIds: selectedLabelIds,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to create task");
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({ queryKey: ["board-activity", boardId] });
      queryClient.invalidateQueries({
        queryKey: ["workspace-boards", workspaceId],
      });
      toast.success("Task created");
      onOpenChange(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const selectedColumnTitle =
    columns.find((c) => c.id === columnId)?.title ?? "Select column";

  const selectedAssigneeLabel =
    assigneeId === "UNASSIGNED"
      ? "Unassigned"
      : members.find((m) => m.userId === assigneeId)?.user.name ?? "Assignee";

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Task title is required");
      return;
    }
    if (!columnId) {
      toast.error("Please select a column");
      return;
    }
    createTaskMutation.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New Task</DialogTitle>
          <DialogDescription>
            Create a task with full details, priority, assignee, and due date.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="create-task-title">Title</Label>
            <Input
              id="create-task-title"
              placeholder="e.g. Implement OAuth callback handling"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={150}
              disabled={createTaskMutation.isPending}
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="create-task-description">Description</Label>
            <Textarea
              id="create-task-description"
              placeholder="Add details, acceptance criteria, or links..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={5000}
              disabled={createTaskMutation.isPending}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Status (Column)
              </Label>
              <Select
                value={columnId}
                onValueChange={(value) => value && setColumnId(value)}
                disabled={createTaskMutation.isPending || columns.length === 0}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    <span>{selectedColumnTitle}</span>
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
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Priority</Label>
              <Select
                value={priority}
                onValueChange={(value) => {
                  if (value === "LOW" || value === "MEDIUM" || value === "HIGH") {
                    setPriority(value);
                  }
                }}
                disabled={createTaskMutation.isPending}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    <span>{priority}</span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="HIGH">HIGH</SelectItem>
                  <SelectItem value="MEDIUM">MEDIUM</SelectItem>
                  <SelectItem value="LOW">LOW</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Assignee</Label>
              <Select
                value={assigneeId}
                onValueChange={(value) => value && setAssigneeId(value)}
                disabled={createTaskMutation.isPending}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    <span>{selectedAssigneeLabel}</span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
                  {members.map((m) => (
                    <SelectItem key={m.userId} value={m.userId}>
                      {m.user.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="create-task-due-date"
                className="flex items-center gap-1 text-xs text-muted-foreground"
              >
                <Calendar className="size-3" />
                Due Date
              </Label>
              <div className="flex items-center gap-1">
                <Input
                  id="create-task-due-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  disabled={createTaskMutation.isPending}
                />
                {dueDate && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Clear due date"
                    onClick={() => setDueDate("")}
                  >
                    <X className="size-3.5" />
                  </Button>
                )}
              </div>
            </div>
          </div>

          {labels.length > 0 && (
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1 text-xs text-muted-foreground">
                <Tag className="size-3" />
                Labels
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {labels.map((label) => {
                  const selected = selectedLabelIds.includes(label.id);
                  const cfg = getLabelColor(label.color);
                  return (
                    <button
                      key={label.id}
                      type="button"
                      onClick={() => toggleLabel(label.id)}
                      aria-pressed={selected}
                      className={cn(
                        "inline-flex h-6 items-center gap-1.5 rounded-full border px-2 text-xs font-medium transition-all",
                        selected
                          ? cn(cfg.badgeClass, "ring-1 ring-foreground/20")
                          : "border-border bg-background text-muted-foreground hover:bg-muted/60"
                      )}
                    >
                      <span
                        className={cn("size-1.5 rounded-full", cfg.dotClass)}
                      />
                      <span>{label.name}</span>
                      {selected && <Check className="size-3" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={createTaskMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                createTaskMutation.isPending || !title.trim() || !columnId
              }
            >
              {createTaskMutation.isPending ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : null}
              Create Task
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
