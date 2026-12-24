"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Calendar,
  Check,
  CheckSquare,
  Eye,
  Loader2,
  MessageSquare,
  Pencil,
  Plus,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { MarkdownPreview } from "@/components/kanban/markdown-preview";
import { MentionCommentInput } from "@/components/kanban/mention-comment-input";
import { PriorityBadge } from "@/components/kanban/priority-badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/user-avatar";
import type { TaskPriority, WorkspaceRole } from "@/generated/prisma/enums";
import { getLabelColor } from "@/lib/board-colors";
import { formatActivityMessage, formatRelativeTime } from "@/lib/format";
import { tokenizeMentions } from "@/lib/mentions";
import { canDeleteTask, canModifyComment } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import type {
  BoardLabelItem,
  ColumnWithTasks,
  TaskDetailPayload,
  WorkspaceMemberItem,
} from "@/types/kanban";

interface TaskDetailSheetProps {
  taskId: string | null;
  boardId: string;
  columns: ColumnWithTasks[];
  members: WorkspaceMemberItem[];
  boardLabels: BoardLabelItem[];
  currentUserId: string;
  currentUserRole: WorkspaceRole;
  onClose: () => void;
}

export function TaskDetailSheet({
  taskId,
  boardId,
  columns,
  members,
  boardLabels,
  currentUserId,
  currentUserRole,
  onClose,
}: TaskDetailSheetProps) {
  const queryClient = useQueryClient();
  const open = Boolean(taskId);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionMode, setDescriptionMode] = useState<"write" | "preview">(
    "preview"
  );
  const initializedTaskIdRef = useRef<string | null>(null);
  const commentsEndRef = useRef<HTMLDivElement>(null);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [editingSubtaskId, setEditingSubtaskId] = useState<string | null>(null);
  const [editingSubtaskTitle, setEditingSubtaskTitle] = useState("");
  const [commentText, setCommentText] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentContent, setEditingCommentContent] = useState("");

  const taskQuery = useQuery<{ task: TaskDetailPayload }>({
    queryKey: ["task", taskId],
    queryFn: async () => {
      const res = await fetch(`/api/tasks/${taskId}`);
      if (!res.ok) throw new Error("Failed to load task details");
      return res.json();
    },
    enabled: open,
    refetchInterval: open ? 4000 : false,
  });

  const task = taskQuery.data?.task;

  useEffect(() => {
    if (!task) {
      initializedTaskIdRef.current = null;
      return;
    }
    const isNewTask = initializedTaskIdRef.current !== task.id;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTitle(task.title);
    setDescription(task.description ?? "");
    if (isNewTask) {
      initializedTaskIdRef.current = task.id;
      setDescriptionMode(task.description?.trim() ? "preview" : "write");
    }
  }, [task]);

  const invalidateBoardAndTask = () => {
    queryClient.invalidateQueries({ queryKey: ["board", boardId] });
    queryClient.invalidateQueries({ queryKey: ["board-activity", boardId] });
    if (taskId) {
      queryClient.invalidateQueries({ queryKey: ["task", taskId] });
    }
  };

  const updateTaskMutation = useMutation({
    mutationFn: async (payload: {
      title?: string;
      description?: string | null;
      priority?: TaskPriority;
      assigneeId?: string | null;
      dueDate?: string | null;
      labelIds?: string[];
    }) => {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update task");
      return json;
    },
    onSuccess: () => {
      invalidateBoardAndTask();
      toast.success("Task updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const moveColumnMutation = useMutation({
    mutationFn: async (targetColumnId: string) => {
      const targetCol = columns.find((c) => c.id === targetColumnId);
      const lastTask = targetCol?.tasks[targetCol.tasks.length - 1];
      const res = await fetch(`/api/tasks/${taskId}/move`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetColumnId,
          prevPosition: lastTask?.position ?? null,
          nextPosition: null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to move task");
      return json;
    },
    onSuccess: () => {
      invalidateBoardAndTask();
      toast.success("Task moved");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete task");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({ queryKey: ["board-activity", boardId] });
      toast.success("Task deleted");
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const addCommentMutation = useMutation({
    mutationFn: async (content: string) => {
      const res = await fetch(`/api/tasks/${taskId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to post comment");
      return json;
    },
    onSuccess: () => {
      setCommentText("");
      invalidateBoardAndTask();
      requestAnimationFrame(() => {
        setTimeout(() => {
          commentsEndRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "end",
          });
        }, 120);
      });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const editCommentMutation = useMutation({
    mutationFn: async (input: { commentId: string; content: string }) => {
      const res = await fetch(`/api/comments/${input.commentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: input.content }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update comment");
      return json;
    },
    onSuccess: () => {
      setEditingCommentId(null);
      setEditingCommentContent("");
      invalidateBoardAndTask();
      toast.success("Comment updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteCommentMutation = useMutation({
    mutationFn: async (commentId: string) => {
      const res = await fetch(`/api/comments/${commentId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete comment");
      return json;
    },
    onSuccess: () => {
      invalidateBoardAndTask();
      toast.success("Comment deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const addSubtaskMutation = useMutation({
    mutationFn: async (subtaskTitle: string) => {
      const res = await fetch(`/api/tasks/${taskId}/subtasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: subtaskTitle }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to add subtask");
      return json;
    },
    onSuccess: () => {
      setNewSubtaskTitle("");
      invalidateBoardAndTask();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateSubtaskMutation = useMutation({
    mutationFn: async (input: {
      subtaskId: string;
      title?: string;
      completed?: boolean;
    }) => {
      const res = await fetch(`/api/subtasks/${input.subtaskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: input.title,
          completed: input.completed,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update subtask");
      return json;
    },
    onSuccess: () => {
      setEditingSubtaskId(null);
      setEditingSubtaskTitle("");
      invalidateBoardAndTask();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteSubtaskMutation = useMutation({
    mutationFn: async (subtaskId: string) => {
      const res = await fetch(`/api/subtasks/${subtaskId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete subtask");
      return json;
    },
    onSuccess: () => {
      invalidateBoardAndTask();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const dueDateValue = task?.dueDate
    ? new Date(task.dueDate).toISOString().slice(0, 10)
    : "";

  return (
    <Sheet open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <SheetHeader className="shrink-0 border-b border-border px-5 py-4 pr-12">
          <div className="flex items-center justify-between gap-2">
            {task ? (
              <div className="flex items-center gap-2">
                <PriorityBadge priority={task.priority} />
                <span className="text-xs text-muted-foreground">
                  in {task.column.title}
                </span>
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">Loading...</span>
            )}

            {task &&
              canDeleteTask(
                currentUserRole,
                task.creatorId === currentUserId
              ) && (
                <AlertDialog>
                  <AlertDialogTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="xs"
                        className="text-destructive hover:text-destructive"
                      />
                    }
                  >
                    <Trash2 className="mr-1 size-3.5" />
                    Delete
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete task?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will permanently remove &quot;{task.title}&quot;
                        and all of its comments.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        variant="destructive"
                        onClick={() => deleteTaskMutation.mutate()}
                      >
                        Delete Task
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
          </div>
          <SheetTitle className="sr-only">
            {task ? task.title : "Task Details"}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Edit task properties, comments, and activity history.
          </SheetDescription>
        </SheetHeader>

        {taskQuery.isLoading || !task ? (
          <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 size-4 animate-spin" />
            Loading task...
          </div>
        ) : (
          <ScrollArea className="min-h-0 flex-1">
            <div className="space-y-6 p-5 pb-8">
              {/* Editable Title & Description */}
              <div className="space-y-3">
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={() => {
                    const trimmed = title.trim();
                    if (trimmed && trimmed !== task.title) {
                      updateTaskMutation.mutate({ title: trimmed });
                    }
                  }}
                  className="h-auto border-transparent px-0 text-lg font-semibold shadow-none focus-visible:border-border focus-visible:px-2"
                />

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs text-muted-foreground">
                      Description
                    </Label>
                    <div
                      role="group"
                      aria-label="Description mode"
                      className="inline-flex items-center rounded-md border border-border bg-muted/40 p-0.5"
                    >
                      <Button
                        type="button"
                        variant={
                          descriptionMode === "write" ? "secondary" : "ghost"
                        }
                        size="xs"
                        className="h-5 gap-1 px-2 text-[11px]"
                        aria-pressed={descriptionMode === "write"}
                        onClick={() => setDescriptionMode("write")}
                      >
                        <Pencil className="size-2.5" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant={
                          descriptionMode === "preview" ? "secondary" : "ghost"
                        }
                        size="xs"
                        className="h-5 gap-1 px-2 text-[11px]"
                        aria-pressed={descriptionMode === "preview"}
                        onClick={() => setDescriptionMode("preview")}
                      >
                        <Eye className="size-2.5" />
                        Preview
                      </Button>
                    </div>
                  </div>

                  {descriptionMode === "write" ? (
                    <div className="space-y-1">
                      <Textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        onKeyDown={(e) => {
                          if (
                            (e.metaKey || e.ctrlKey) &&
                            e.key === "Enter" &&
                            description !== (task.description ?? "")
                          ) {
                            e.preventDefault();
                            updateTaskMutation.mutate({
                              description: description.trim() || null,
                            });
                            setDescriptionMode(
                              description.trim() ? "preview" : "write"
                            );
                          }
                        }}
                        placeholder="Add details using Markdown (**bold**, - lists, `code`, [links](https://...))..."
                        rows={5}
                        className="font-mono text-xs leading-relaxed"
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Markdown supported: **bold**, *italic*, lists, `code`,
                        ```blocks```, and links.
                      </p>
                    </div>
                  ) : description.trim() ? (
                    <div
                      onClick={() => setDescriptionMode("write")}
                      title="Click to edit description"
                      className="min-h-[84px] cursor-text rounded-md border border-border/70 bg-muted/20 p-3 transition-colors hover:border-border"
                    >
                      <MarkdownPreview content={description} />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDescriptionMode("write")}
                      className="flex min-h-[72px] w-full items-center justify-center rounded-md border border-dashed border-border/80 bg-muted/15 p-3 text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                    >
                      No description yet — click to write Markdown
                    </button>
                  )}

                  {description !== (task.description ?? "") && (
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        onClick={() => setDescription(task.description ?? "")}
                      >
                        Reset
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        disabled={updateTaskMutation.isPending}
                        onClick={() => {
                          const trimmed = description.trim();
                          updateTaskMutation.mutate({
                            description: trimmed || null,
                          });
                          if (trimmed) {
                            setDescriptionMode("preview");
                          }
                        }}
                      >
                        Save Description
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* Properties Grid */}
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/25 p-3.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Status (Column)
                  </Label>
                  <Select
                    value={task.columnId}
                    onValueChange={(value) => {
                      if (value && value !== task.columnId) {
                        moveColumnMutation.mutate(value);
                      }
                    }}
                  >
                    <SelectTrigger className="w-full bg-background">
                      <SelectValue>
                        <span>
                          {columns.find((c) => c.id === task.columnId)?.title ??
                            task.column.title}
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
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Priority
                  </Label>
                  <Select
                    value={task.priority}
                    onValueChange={(value) => {
                      if (
                        (value === "LOW" ||
                          value === "MEDIUM" ||
                          value === "HIGH") &&
                        value !== task.priority
                      ) {
                        updateTaskMutation.mutate({ priority: value });
                      }
                    }}
                  >
                    <SelectTrigger className="w-full bg-background">
                      <SelectValue>
                        <span>{task.priority}</span>
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="HIGH">HIGH</SelectItem>
                      <SelectItem value="MEDIUM">MEDIUM</SelectItem>
                      <SelectItem value="LOW">LOW</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Assignee
                  </Label>
                  <Select
                    value={task.assigneeId ?? "UNASSIGNED"}
                    onValueChange={(value) => {
                      if (!value) return;
                      const nextId = value === "UNASSIGNED" ? null : value;
                      if (nextId !== task.assigneeId) {
                        updateTaskMutation.mutate({ assigneeId: nextId });
                      }
                    }}
                  >
                    <SelectTrigger className="w-full bg-background">
                      <SelectValue>
                        <span>
                          {task.assignee ? task.assignee.name : "Unassigned"}
                        </span>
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

                <div className="space-y-1">
                  <Label
                    htmlFor="task-due-date"
                    className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-muted-foreground"
                  >
                    <Calendar className="size-3" />
                    Due Date
                  </Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      id="task-due-date"
                      type="date"
                      value={dueDateValue}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateTaskMutation.mutate({
                          dueDate: val
                            ? new Date(`${val}T12:00:00.000Z`).toISOString()
                            : null,
                        });
                      }}
                      className="bg-background"
                    />
                  </div>
                </div>
              </div>

              {/* Labels Section */}
              <div className="space-y-2">
                <Label className="flex items-center gap-1 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <Tag className="size-3" />
                  Labels
                </Label>
                {boardLabels.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No board labels yet. Create labels from the board header.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {boardLabels.map((label) => {
                      const activeIds = task.labels.map((l) => l.id);
                      const isAttached = activeIds.includes(label.id);
                      const cfg = getLabelColor(label.color);
                      return (
                        <button
                          key={label.id}
                          type="button"
                          disabled={updateTaskMutation.isPending}
                          aria-pressed={isAttached}
                          onClick={() => {
                            const nextIds = isAttached
                              ? activeIds.filter((id) => id !== label.id)
                              : [...activeIds, label.id];
                            updateTaskMutation.mutate({ labelIds: nextIds });
                          }}
                          className={cn(
                            "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-all",
                            isAttached
                              ? cn(cfg.badgeClass, "ring-1 ring-foreground/20")
                              : "border-border bg-background text-muted-foreground hover:bg-muted/60"
                          )}
                        >
                          <span
                            className={cn(
                              "size-1.5 rounded-full",
                              cfg.dotClass
                            )}
                          />
                          <span>{label.name}</span>
                          {isAttached && <Check className="size-3" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Checklist / Subtasks Section */}
              {(() => {
                const totalSubtasks = task.subtasks.length;
                const completedSubtasks = task.subtasks.filter(
                  (s) => s.completed
                ).length;
                const progressPct =
                  totalSubtasks > 0
                    ? Math.round((completedSubtasks / totalSubtasks) * 100)
                    : 0;
                const allDone =
                  totalSubtasks > 0 && completedSubtasks === totalSubtasks;

                return (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
                        <CheckSquare className="size-3" />
                        Checklist
                      </Label>
                      {totalSubtasks > 0 && (
                        <span
                          className={cn(
                            "text-[11px] font-medium",
                            allDone
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-muted-foreground"
                          )}
                        >
                          {completedSubtasks}/{totalSubtasks} · {progressPct}%
                        </span>
                      )}
                    </div>

                    {totalSubtasks > 0 && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-300",
                            allDone ? "bg-emerald-500" : "bg-foreground/75"
                          )}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    )}

                    {totalSubtasks > 0 && (
                      <div className="space-y-1.5">
                        {task.subtasks.map((subtask) => {
                          const isEditing = editingSubtaskId === subtask.id;
                          return (
                            <div
                              key={subtask.id}
                              className="group flex items-center gap-2 rounded-md border border-border/60 bg-card px-2.5 py-1.5 transition-colors hover:border-border"
                            >
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={subtask.completed}
                                aria-label={`Mark "${subtask.title}" as ${subtask.completed ? "incomplete" : "complete"}`}
                                disabled={updateSubtaskMutation.isPending}
                                onClick={() =>
                                  updateSubtaskMutation.mutate({
                                    subtaskId: subtask.id,
                                    completed: !subtask.completed,
                                  })
                                }
                                className={cn(
                                  "flex size-4 shrink-0 items-center justify-center rounded border transition-colors",
                                  subtask.completed
                                    ? "border-emerald-500 bg-emerald-500 text-white"
                                    : "border-muted-foreground/40 bg-background hover:border-foreground"
                                )}
                              >
                                {subtask.completed && (
                                  <Check className="size-3 stroke-[2.5]" />
                                )}
                              </button>

                              {isEditing ? (
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    const trimmed = editingSubtaskTitle.trim();
                                    if (!trimmed) return;
                                    updateSubtaskMutation.mutate({
                                      subtaskId: subtask.id,
                                      title: trimmed,
                                    });
                                  }}
                                  className="flex flex-1 items-center gap-1"
                                >
                                  <Input
                                    value={editingSubtaskTitle}
                                    onChange={(e) =>
                                      setEditingSubtaskTitle(e.target.value)
                                    }
                                    maxLength={200}
                                    className="h-6 px-1.5 text-xs"
                                    autoFocus
                                  />
                                  <Button
                                    type="submit"
                                    size="xs"
                                    disabled={
                                      updateSubtaskMutation.isPending ||
                                      !editingSubtaskTitle.trim()
                                    }
                                  >
                                    Save
                                  </Button>
                                  <Button
                                    type="button"
                                    size="icon-xs"
                                    variant="ghost"
                                    onClick={() => setEditingSubtaskId(null)}
                                  >
                                    <X className="size-3" />
                                  </Button>
                                </form>
                              ) : (
                                <>
                                  <span
                                    onDoubleClick={() => {
                                      setEditingSubtaskId(subtask.id);
                                      setEditingSubtaskTitle(subtask.title);
                                    }}
                                    className={cn(
                                      "flex-1 text-sm leading-snug",
                                      subtask.completed &&
                                        "text-muted-foreground line-through"
                                    )}
                                  >
                                    {subtask.title}
                                  </span>
                                  <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                                    <button
                                      type="button"
                                      aria-label={`Edit "${subtask.title}"`}
                                      onClick={() => {
                                        setEditingSubtaskId(subtask.id);
                                        setEditingSubtaskTitle(subtask.title);
                                      }}
                                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                                    >
                                      <Pencil className="size-3" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Delete "${subtask.title}"`}
                                      disabled={deleteSubtaskMutation.isPending}
                                      onClick={() =>
                                        deleteSubtaskMutation.mutate(subtask.id)
                                      }
                                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                                    >
                                      <Trash2 className="size-3" />
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = newSubtaskTitle.trim();
                        if (!trimmed) return;
                        addSubtaskMutation.mutate(trimmed);
                      }}
                      className="flex items-center gap-2"
                    >
                      <Input
                        placeholder="Add a subtask..."
                        value={newSubtaskTitle}
                        onChange={(e) => setNewSubtaskTitle(e.target.value)}
                        maxLength={200}
                        disabled={addSubtaskMutation.isPending}
                        className="h-8 text-xs"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        variant="outline"
                        className="h-8 shrink-0 text-xs"
                        disabled={
                          addSubtaskMutation.isPending ||
                          !newSubtaskTitle.trim()
                        }
                      >
                        {addSubtaskMutation.isPending ? (
                          <Loader2 className="mr-1 size-3 animate-spin" />
                        ) : (
                          <Plus className="mr-1 size-3" />
                        )}
                        Add
                      </Button>
                    </form>
                  </div>
                );
              })()}

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Created by {task.creator.name}</span>
                <span>Updated {formatRelativeTime(task.updatedAt)}</span>
              </div>

              <Separator />

              {/* Comments & Activity Tabs */}
              <Tabs defaultValue="comments">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="comments">
                    <MessageSquare className="mr-1.5 size-3.5" />
                    Comments ({task.comments.length})
                  </TabsTrigger>
                  <TabsTrigger value="activity">
                    <Activity className="mr-1.5 size-3.5" />
                    Activity ({task.activities.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="comments" className="mt-4 space-y-4">
                  <MentionCommentInput
                    value={commentText}
                    onChange={setCommentText}
                    onSubmit={(trimmed) => addCommentMutation.mutate(trimmed)}
                    members={members}
                    currentUserId={currentUserId}
                    isSubmitting={addCommentMutation.isPending}
                  />

                  {task.comments.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      No comments yet. Start the discussion above.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {task.comments.map((comment) => {
                        const canModify = canModifyComment(
                          currentUserRole,
                          comment.authorId === currentUserId
                        );
                        const isEdited =
                          new Date(comment.updatedAt).getTime() -
                            new Date(comment.createdAt).getTime() >
                          1000;

                        return (
                          <div
                            key={comment.id}
                            className="rounded-lg border border-border/70 bg-card p-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <UserAvatar
                                  name={comment.author.name}
                                  image={comment.author.image}
                                  size="sm"
                                />
                                <div>
                                  <span className="text-xs font-medium">
                                    {comment.author.name}
                                  </span>
                                  <span className="ml-2 text-[11px] text-muted-foreground">
                                    {formatRelativeTime(comment.createdAt)}
                                    {isEdited ? " (edited)" : ""}
                                  </span>
                                </div>
                              </div>

                              {canModify &&
                                editingCommentId !== comment.id && (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingCommentId(comment.id);
                                        setEditingCommentContent(
                                          comment.content
                                        );
                                      }}
                                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                                      aria-label="Edit comment"
                                    >
                                      <Pencil className="size-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        deleteCommentMutation.mutate(comment.id)
                                      }
                                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                                      aria-label="Delete comment"
                                    >
                                      <Trash2 className="size-3" />
                                    </button>
                                  </div>
                                )}
                            </div>

                            {editingCommentId === comment.id ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  const trimmed =
                                    editingCommentContent.trim();
                                  if (!trimmed) return;
                                  editCommentMutation.mutate({
                                    commentId: comment.id,
                                    content: trimmed,
                                  });
                                }}
                                className="mt-2 space-y-2"
                              >
                                <Textarea
                                  value={editingCommentContent}
                                  onChange={(e) =>
                                    setEditingCommentContent(e.target.value)
                                  }
                                  rows={2}
                                  autoFocus
                                />
                                <div className="flex justify-end gap-1.5">
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="ghost"
                                    onClick={() => setEditingCommentId(null)}
                                  >
                                    Cancel
                                  </Button>
                                  <Button
                                    type="submit"
                                    size="xs"
                                    disabled={editCommentMutation.isPending}
                                  >
                                    Save
                                  </Button>
                                </div>
                              </form>
                            ) : (
                              <p className="mt-2 text-sm whitespace-pre-wrap text-foreground/90">
                                {tokenizeMentions(
                                  comment.content,
                                  members.map((m) => ({
                                    id: m.userId,
                                    name: m.user.name,
                                    email: m.user.email,
                                  }))
                                ).map((token, idx) =>
                                  token.type === "mention" ? (
                                    <span
                                      key={`${comment.id}-m-${idx}`}
                                      className={cn(
                                        "inline-block rounded px-1 py-0.25 text-xs font-medium",
                                        token.userId === currentUserId
                                          ? "bg-primary/15 text-primary ring-1 ring-primary/25"
                                          : "bg-muted text-foreground"
                                      )}
                                    >
                                      {token.text}
                                    </span>
                                  ) : (
                                    <span key={`${comment.id}-t-${idx}`}>
                                      {token.text}
                                    </span>
                                  )
                                )}
                              </p>
                            )}
                          </div>
                        );
                      })}
                      <div ref={commentsEndRef} />
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="activity" className="mt-4">
                  {task.activities.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      No activity history for this task yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {task.activities.map((item) => (
                        <div key={item.id} className="flex items-start gap-2.5">
                          <UserAvatar
                            name={item.actor.name}
                            image={item.actor.image}
                            size="sm"
                            className="mt-0.5"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs leading-relaxed">
                              <span className="font-medium">
                                {item.actor.name}
                              </span>{" "}
                              <span className="text-muted-foreground">
                                {formatActivityMessage(
                                  item.action,
                                  item.metadata,
                                  task.title
                                )}
                              </span>
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {formatRelativeTime(item.createdAt)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          </ScrollArea>
        )}
      </SheetContent>
    </Sheet>
  );
}
