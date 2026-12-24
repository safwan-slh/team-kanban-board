"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Calendar,
  Check,
  Loader2,
  MessageSquare,
  Pencil,
  Send,
  Tag,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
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
    if (task) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTitle(task.title);
      setDescription(task.description ?? "");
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

  const dueDateValue = task?.dueDate
    ? new Date(task.dueDate).toISOString().slice(0, 10)
    : "";

  return (
    <Sheet open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="border-b border-border px-5 py-4 pr-12">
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
          <ScrollArea className="flex-1">
            <div className="space-y-6 p-5">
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

                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Description
                  </Label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Add details, acceptance criteria, or links..."
                    rows={3}
                  />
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
                        onClick={() =>
                          updateTaskMutation.mutate({
                            description: description.trim() || null,
                          })
                        }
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
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = commentText.trim();
                      if (!trimmed) return;
                      addCommentMutation.mutate(trimmed);
                    }}
                    className="flex gap-2"
                  >
                    <Input
                      placeholder="Write a comment..."
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      disabled={addCommentMutation.isPending}
                    />
                    <Button
                      type="submit"
                      size="icon"
                      disabled={
                        addCommentMutation.isPending || !commentText.trim()
                      }
                      aria-label="Send comment"
                    >
                      {addCommentMutation.isPending ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Send className="size-4" />
                      )}
                    </Button>
                  </form>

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
                                {comment.content}
                              </p>
                            )}
                          </div>
                        );
                      })}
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
