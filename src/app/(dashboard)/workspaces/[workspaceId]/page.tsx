"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Columns3,
  FolderKanban,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { WorkspaceRole } from "@/generated/prisma/enums";
import { canManageBoards } from "@/lib/rbac";
import type { BoardSummary } from "@/types/kanban";

export default function WorkspaceOverviewPage() {
  const params = useParams<{ workspaceId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const workspaceId = params.workspaceId;

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const [editingBoard, setEditingBoard] = useState<BoardSummary | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [deletingBoard, setDeletingBoard] = useState<BoardSummary | null>(null);

  const wsQuery = useQuery<{
    workspace: { id: string; name: string; role: WorkspaceRole };
  }>({
    queryKey: ["workspace", workspaceId],
    queryFn: async () => {
      const res = await fetch(`/api/workspaces/${workspaceId}`);
      if (!res.ok) throw new Error("Failed to load workspace");
      return res.json();
    },
  });

  const boardsQuery = useQuery<{
    currentUserRole: WorkspaceRole;
    boards: BoardSummary[];
  }>({
    queryKey: ["workspace-boards", workspaceId],
    queryFn: async () => {
      const res = await fetch(`/api/workspaces/${workspaceId}/boards`);
      if (!res.ok) throw new Error("Failed to load boards");
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (input: { title: string; description: string }) => {
      const res = await fetch(`/api/workspaces/${workspaceId}/boards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create board");
      return json.board as { id: string; title: string };
    },
    onSuccess: (board) => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-boards", workspaceId],
      });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      toast.success(`Board "${board.title}" created`);
      router.push(`/workspaces/${workspaceId}/boards/${board.id}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: async (input: {
      boardId: string;
      title: string;
      description: string;
    }) => {
      const res = await fetch(`/api/boards/${input.boardId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: input.title,
          description: input.description,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update board");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-boards", workspaceId],
      });
      setEditingBoard(null);
      toast.success("Board updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (boardId: string) => {
      const res = await fetch(`/api/boards/${boardId}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete board");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-boards", workspaceId],
      });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setDeletingBoard(null);
      toast.success("Board deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const workspace = wsQuery.data?.workspace;
  const boards = boardsQuery.data?.boards ?? [];
  const role = boardsQuery.data?.currentUserRole ?? workspace?.role;
  const canManage = role ? canManageBoards(role) : false;

  if (wsQuery.isLoading || boardsQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 p-6 sm:p-8">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-6 sm:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight">
              {workspace?.name ?? "Workspace"}
            </h1>
            {role && <Badge variant="secondary">{role}</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">
            Open a Kanban board or manage your workspace team.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href={`/workspaces/${workspaceId}/members`} />}
          >
            <Users className="mr-1.5 size-4" />
            Members
          </Button>
          {canManage && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 size-4" />
              New Board
            </Button>
          )}
        </div>
      </div>

      {boards.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <FolderKanban className="mb-3 size-8 text-muted-foreground" />
            <p className="font-medium">No boards in this workspace yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {canManage
                ? "Create your first board to start tracking tasks."
                : "Ask a workspace owner or admin to create a board."}
            </p>
            {canManage && (
              <Button className="mt-4" onClick={() => setCreateOpen(true)}>
                <Plus className="mr-1.5 size-4" />
                Create Board
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {boards.map((board) => (
            <Card
              key={board.id}
              className="flex flex-col justify-between border-border/80 transition-colors hover:border-foreground/30"
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/workspaces/${workspaceId}/boards/${board.id}`}
                    className="min-w-0 flex-1"
                  >
                    <CardTitle className="truncate text-base hover:underline">
                      {board.title}
                    </CardTitle>
                  </Link>
                  {canManage && (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            aria-label="Board options"
                          />
                        }
                      >
                        <MoreHorizontal className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => {
                            setEditingBoard(board);
                            setEditTitle(board.title);
                            setEditDescription(board.description ?? "");
                          }}
                        >
                          <Pencil className="mr-2 size-3.5" />
                          Edit Board
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingBoard(board)}
                        >
                          <Trash2 className="mr-2 size-3.5" />
                          Delete Board
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
                <CardDescription className="line-clamp-2 min-h-[2.5rem] text-xs">
                  {board.description || "No description provided."}
                </CardDescription>
              </CardHeader>

              <CardFooter className="flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Columns3 className="size-3.5" />
                  {board.columnCount} cols · {board.taskCount} tasks
                </span>
                <Button
                  variant="ghost"
                  size="xs"
                  nativeButton={false}
                  render={
                    <Link
                      href={`/workspaces/${workspaceId}/boards/${board.id}`}
                    />
                  }
                >
                  Open
                  <ArrowRight className="ml-1 size-3" />
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Create Board Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Board</DialogTitle>
            <DialogDescription>
              Includes default columns: To Do, In Progress, Review, and Done.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (title.trim().length < 2) {
                toast.error("Board title must be at least 2 characters");
                return;
              }
              createMutation.mutate({
                title: title.trim(),
                description: description.trim(),
              });
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="board-title">Title</Label>
              <Input
                id="board-title"
                placeholder="e.g. Engineering Roadmap"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="board-desc">Description (optional)</Label>
              <Textarea
                id="board-desc"
                placeholder="Goals or scope for this board..."
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Create Board
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Board Dialog */}
      <Dialog
        open={Boolean(editingBoard)}
        onOpenChange={(open) => !open && setEditingBoard(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Board</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!editingBoard) return;
              if (editTitle.trim().length < 2) {
                toast.error("Board title must be at least 2 characters");
                return;
              }
              updateMutation.mutate({
                boardId: editingBoard.id,
                title: editTitle.trim(),
                description: editDescription.trim(),
              });
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="edit-board-title">Title</Label>
              <Input
                id="edit-board-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-board-desc">Description</Label>
              <Textarea
                id="edit-board-desc"
                rows={3}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingBoard(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Board AlertDialog */}
      <AlertDialog
        open={Boolean(deletingBoard)}
        onOpenChange={(open) => !open && setDeletingBoard(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete board?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete &quot;{deletingBoard?.title}&quot;
              and all its columns, tasks, comments, and activity logs.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                deletingBoard && deleteMutation.mutate(deletingBoard.id)
              }
            >
              Delete Board
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
