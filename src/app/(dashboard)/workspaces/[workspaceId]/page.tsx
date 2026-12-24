"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Columns3,
  FolderKanban,
  ListTodo,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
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
import { AvatarGroup, AvatarGroupCount } from "@/components/ui/avatar";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/user-avatar";
import { CreateBoardDialog } from "@/components/workspaces/create-board-dialog";
import { InviteMemberDialog } from "@/components/workspaces/invite-member-dialog";
import type { TaskPriority, WorkspaceRole } from "@/generated/prisma/enums";
import { getBoardColor } from "@/lib/board-colors";
import {
  formatActivityMessage,
  formatDueDate,
  formatRelativeTime,
  isOverdue,
} from "@/lib/format";
import { canInviteMembers, canManageBoards } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import {
  filterAndSortBoards,
  getBoardCompletionRate,
  getWorkspaceAccent,
  getWorkspaceMonogram,
  type BoardSortOption,
} from "@/lib/workspace-utils";
import type {
  BoardSummary,
  WorkspaceMemberItem,
  WorkspaceOverviewPayload,
} from "@/types/kanban";

const BOARD_SORT_LABELS: Record<BoardSortOption, string> = {
  updated: "Recently Updated",
  name: "Name (A–Z)",
  tasks: "Most Tasks",
  progress: "Highest Progress",
};

const PRIORITY_STYLES: Record<
  TaskPriority,
  { label: string; className: string }
> = {
  HIGH: {
    label: "High",
    className:
      "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  },
  MEDIUM: {
    label: "Medium",
    className:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  LOW: {
    label: "Low",
    className:
      "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300",
  },
};

export default function WorkspaceOverviewPage() {
  const params = useParams<{ workspaceId: string }>();
  const queryClient = useQueryClient();
  const workspaceId = params.workspaceId;

  const [createOpen, setCreateOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"boards" | "my-tasks" | "activity">(
    "boards"
  );
  const [boardSearch, setBoardSearch] = useState("");
  const [boardSort, setBoardSort] = useState<BoardSortOption>("updated");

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

  const overviewQuery = useQuery<WorkspaceOverviewPayload>({
    queryKey: ["workspace-overview", workspaceId],
    queryFn: async () => {
      const res = await fetch(`/api/workspaces/${workspaceId}/overview`);
      if (!res.ok) throw new Error("Failed to load workspace overview");
      return res.json();
    },
    refetchInterval: 15000,
  });

  const membersQuery = useQuery<{
    members: WorkspaceMemberItem[];
  }>({
    queryKey: ["workspace-members", workspaceId],
    queryFn: async () => {
      const res = await fetch(`/api/workspaces/${workspaceId}/members`);
      if (!res.ok) throw new Error("Failed to load members");
      return res.json();
    },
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
      queryClient.invalidateQueries({
        queryKey: ["workspace-overview", workspaceId],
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
      queryClient.invalidateQueries({
        queryKey: ["workspace-overview", workspaceId],
      });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setDeletingBoard(null);
      toast.success("Board deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const workspace = wsQuery.data?.workspace;
  const boards = useMemo(
    () => boardsQuery.data?.boards ?? [],
    [boardsQuery.data?.boards]
  );
  const role = boardsQuery.data?.currentUserRole ?? workspace?.role;
  const canManage = role ? canManageBoards(role) : false;
  const canInvite = role ? canInviteMembers(role) : false;

  const members = membersQuery.data?.members ?? [];
  const visibleMembers = members.slice(0, 4);
  const overflowMemberCount = Math.max(0, members.length - 4);

  const filteredBoards = useMemo(
    () =>
      filterAndSortBoards(boards, {
        search: boardSearch,
        sort: boardSort,
      }),
    [boards, boardSearch, boardSort]
  );

  const stats = overviewQuery.data?.stats;
  const myTasks = overviewQuery.data?.myTasks ?? [];
  const recentActivities = overviewQuery.data?.recentActivities ?? [];

  const accent = getWorkspaceAccent(workspaceId);
  const monogram = getWorkspaceMonogram(workspace?.name ?? "WS");

  if (wsQuery.isLoading || boardsQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 p-6 sm:p-8">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const overallCompletionRate = stats
    ? getBoardCompletionRate(stats.completedTasks, stats.totalTasks)
    : 0;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 p-6 sm:p-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-xl border text-sm font-semibold tracking-tight",
              accent.badgeClass
            )}
          >
            {monogram}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="truncate text-2xl font-semibold tracking-tight">
                {workspace?.name ?? "Workspace"}
              </h1>
              {role && <Badge variant="secondary">{role}</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">
              Track boards, assigned work, and recent team activity.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {members.length > 0 && (
            <Link
              href={`/workspaces/${workspaceId}/members`}
              title="View workspace members"
              className="flex items-center gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-muted/70"
            >
              <AvatarGroup>
                {visibleMembers.map((member) => (
                  <span
                    key={member.id}
                    title={`${member.user.name} (${member.role})`}
                  >
                    <UserAvatar
                      name={member.user.name}
                      image={member.user.image}
                      size="sm"
                      className="ring-2 ring-background"
                    />
                  </span>
                ))}
                {overflowMemberCount > 0 && (
                  <AvatarGroupCount className="size-6 text-[10px] font-medium">
                    +{overflowMemberCount}
                  </AvatarGroupCount>
                )}
              </AvatarGroup>
            </Link>
          )}
          {canInvite && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setInviteOpen(true)}
            >
              <UserPlus className="mr-1.5 size-4" />
              Invite
            </Button>
          )}
        </div>
      </div>

      {/* Workspace Stats Bar */}
      {overviewQuery.isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <button
            type="button"
            onClick={() => setActiveTab("boards")}
            className="text-left rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Card className="h-full border-border/80 py-0 transition-colors hover:border-foreground/30">
              <CardContent className="flex items-center gap-3 p-3.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-muted/50">
                  <FolderKanban className="size-4 text-muted-foreground" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Boards
                  </p>
                  <p className="text-lg font-semibold tabular-nums">
                    {stats?.boardCount ?? boards.length}
                  </p>
                </div>
              </CardContent>
            </Card>
          </button>

          <Card className="border-border/80 py-0">
            <CardContent className="flex items-center gap-3 p-3.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-muted/50">
                <ListTodo className="size-4 text-muted-foreground" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Total Tasks
                </p>
                <div className="flex items-baseline gap-1.5">
                  <p className="text-lg font-semibold tabular-nums">
                    {stats?.totalTasks ?? 0}
                  </p>
                  {stats && stats.totalTasks > 0 && (
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {overallCompletionRate}% done
                    </span>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <button
            type="button"
            onClick={() => setActiveTab("my-tasks")}
            className="text-left rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Card className="h-full border-border/80 py-0 transition-colors hover:border-foreground/30">
              <CardContent className="flex items-center gap-3 p-3.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-muted/50">
                  <UserCheck className="size-4 text-muted-foreground" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    My Active
                  </p>
                  <p className="text-lg font-semibold tabular-nums">
                    {stats?.myAssignedTasks ?? 0}
                  </p>
                </div>
              </CardContent>
            </Card>
          </button>

          <Card
            className={cn(
              "border-border/80 py-0",
              stats &&
                stats.overdueTasks > 0 &&
                "border-rose-500/40 bg-rose-500/[0.03]"
            )}
          >
            <CardContent className="flex items-center gap-3 p-3.5">
              <div
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-muted/50",
                  stats &&
                    stats.overdueTasks > 0 &&
                    "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                )}
              >
                <AlertTriangle className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Overdue
                </p>
                <p
                  className={cn(
                    "text-lg font-semibold tabular-nums",
                    stats &&
                      stats.overdueTasks > 0 &&
                      "text-rose-600 dark:text-rose-400"
                  )}
                >
                  {stats?.overdueTasks ?? 0}
                </p>
              </div>
            </CardContent>
          </Card>

          <Link
            href={`/workspaces/${workspaceId}/members`}
            className="col-span-2 block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:col-span-1"
          >
            <Card className="h-full border-border/80 py-0 transition-colors hover:border-foreground/30">
              <CardContent className="flex items-center gap-3 p-3.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-muted/50">
                  <Users className="size-4 text-muted-foreground" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Members
                  </p>
                  <p className="text-lg font-semibold tabular-nums">
                    {stats?.memberCount ?? 0}
                  </p>
                </div>
              </CardContent>
            </Card>
          </Link>
        </div>
      )}

      {/* Main Content Tabs: Boards | My Tasks | Activity */}
      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          if (value) setActiveTab(value as "boards" | "my-tasks" | "activity");
        }}
        className="space-y-4"
      >
        <div className="flex flex-col gap-3 border-b border-border/70 pb-2 sm:flex-row sm:items-center sm:justify-between">
          <TabsList variant="line" className="gap-2 p-0">
            <TabsTrigger value="boards" className="px-2 py-1.5 text-sm">
              <FolderKanban className="size-3.5" />
              Boards
              <Badge
                variant="secondary"
                className="ml-0.5 h-4 px-1.5 text-[10px] tabular-nums"
              >
                {boards.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="my-tasks" className="px-2 py-1.5 text-sm">
              <UserCheck className="size-3.5" />
              My Tasks
              <Badge
                variant="secondary"
                className="ml-0.5 h-4 px-1.5 text-[10px] tabular-nums"
              >
                {stats?.myAssignedTasks ?? myTasks.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="activity" className="px-2 py-1.5 text-sm">
              <Activity className="size-3.5" />
              Activity
            </TabsTrigger>
          </TabsList>

          {activeTab === "boards" && (boards.length > 0 || canManage) && (
            <div className="flex flex-wrap items-center gap-2">
              {boards.length > 0 && (
                <>
                  <div className="relative w-full sm:w-52">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={boardSearch}
                      onChange={(e) => setBoardSearch(e.target.value)}
                      placeholder="Filter boards..."
                      aria-label="Filter boards"
                      className="h-8 pl-8 pr-7 text-xs"
                    />
                    {boardSearch && (
                      <button
                        type="button"
                        onClick={() => setBoardSearch("")}
                        aria-label="Clear board search"
                        className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>

                  <Select
                    value={boardSort}
                    onValueChange={(value) => {
                      if (value) setBoardSort(value as BoardSortOption);
                    }}
                  >
                    <SelectTrigger
                      size="default"
                      aria-label="Sort boards"
                      className="w-full sm:w-[164px]"
                    >
                      <span className="flex items-center gap-1.5 truncate text-xs">
                        <ArrowUpDown className="size-3.5 text-muted-foreground" />
                        {BOARD_SORT_LABELS[boardSort]}
                      </span>
                    </SelectTrigger>
                    <SelectContent align="end">
                      <SelectItem value="updated">Recently Updated</SelectItem>
                      <SelectItem value="name">Name (A–Z)</SelectItem>
                      <SelectItem value="tasks">Most Tasks</SelectItem>
                      <SelectItem value="progress">Highest Progress</SelectItem>
                    </SelectContent>
                  </Select>
                </>
              )}

              {canManage && (
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="mr-1.5 size-4" />
                  New Board
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Boards Tab */}
        <TabsContent value="boards" className="mt-0">
          {boards.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                <FolderKanban className="mb-3 size-8 text-muted-foreground" />
                <p className="font-medium">No boards in this workspace yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {canManage
                    ? "Create your first board from a template to start tracking tasks."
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
          ) : filteredBoards.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-10 text-center">
                <Search className="mb-2 size-5 text-muted-foreground" />
                <p className="text-sm font-medium">
                  No boards match &quot;{boardSearch}&quot;
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => setBoardSearch("")}
                >
                  Clear search
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredBoards.map((board) => {
                const completed = board.completedTaskCount ?? 0;
                const rate = getBoardCompletionRate(completed, board.taskCount);

                return (
                  <Card
                    key={board.id}
                    className="group flex flex-col justify-between border-border/80 transition-all hover:border-foreground/30 hover:shadow-sm"
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/workspaces/${workspaceId}/boards/${board.id}`}
                          className="min-w-0 flex-1"
                        >
                          <CardTitle className="truncate text-base group-hover:underline">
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

                      <CardDescription className="line-clamp-2 min-h-[2.25rem] text-xs">
                        {board.description || "No description provided."}
                      </CardDescription>

                      {/* Progress bar */}
                      <div className="space-y-1.5 pt-2">
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="size-3" />
                            {board.taskCount > 0
                              ? `${completed}/${board.taskCount} completed`
                              : "No tasks yet"}
                          </span>
                          <span className="font-medium tabular-nums">
                            {rate}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              rate === 100 && board.taskCount > 0
                                ? "bg-emerald-500"
                                : "bg-foreground/80"
                            )}
                            style={{ width: `${rate}%` }}
                          />
                        </div>
                      </div>
                    </CardHeader>

                    <CardFooter className="flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1">
                          <Columns3 className="size-3.5" />
                          {board.columnCount} cols
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="size-3" />
                          {formatRelativeTime(board.updatedAt)}
                        </span>
                      </div>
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
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* My Tasks Tab */}
        <TabsContent value="my-tasks" className="mt-0">
          {overviewQuery.isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 rounded-lg" />
              ))}
            </div>
          ) : myTasks.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <CheckCircle2 className="mb-2 size-6 text-muted-foreground" />
                <p className="text-sm font-medium">All caught up!</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  No active tasks assigned to you across this workspace.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="divide-y divide-border/60 rounded-xl border border-border/80 bg-card">
              {myTasks.map((task) => {
                const priorityMeta = PRIORITY_STYLES[task.priority];
                const colColor = getBoardColor(task.column.color);
                const overdue = isOverdue(task.dueDate);

                return (
                  <Link
                    key={task.id}
                    href={`/workspaces/${workspaceId}/boards/${task.board.id}?task=${task.id}`}
                    className="flex items-center justify-between gap-4 p-3.5 transition-colors hover:bg-muted/40"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate text-sm font-medium">
                        {task.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="truncate font-medium text-foreground/80">
                          {task.board.title}
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          {colColor && (
                            <span
                              className={cn(
                                "size-1.5 rounded-full",
                                colColor.dotClass
                              )}
                            />
                          )}
                          {task.column.title}
                        </span>
                        {task.subtaskSummary.total > 0 && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <CheckSquare className="size-3" />
                              {task.subtaskSummary.completed}/
                              {task.subtaskSummary.total}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      {task.dueDate && (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 text-xs tabular-nums",
                            overdue
                              ? "font-medium text-rose-600 dark:text-rose-400"
                              : "text-muted-foreground"
                          )}
                        >
                          <Calendar className="size-3.5" />
                          {formatDueDate(task.dueDate)}
                        </span>
                      )}
                      <Badge
                        variant="outline"
                        className={cn(
                          "px-1.5 py-0 text-[10px] font-medium",
                          priorityMeta.className
                        )}
                      >
                        {priorityMeta.label}
                      </Badge>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Activity Tab */}
        <TabsContent value="activity" className="mt-0">
          {overviewQuery.isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 rounded-lg" />
              ))}
            </div>
          ) : recentActivities.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Activity className="mb-2 size-6 text-muted-foreground" />
                <p className="text-sm font-medium">No activity yet</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Updates across your boards will appear here.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="divide-y divide-border/60 rounded-xl border border-border/80 bg-card">
              {recentActivities.map((act) => {
                const href = act.taskId
                  ? `/workspaces/${workspaceId}/boards/${act.board.id}?task=${act.taskId}`
                  : `/workspaces/${workspaceId}/boards/${act.board.id}`;
                const message = formatActivityMessage(
                  act.action,
                  act.metadata,
                  act.task?.title
                );

                return (
                  <Link
                    key={act.id}
                    href={href}
                    className="flex items-start gap-3 p-3.5 transition-colors hover:bg-muted/40"
                  >
                    <UserAvatar
                      name={act.actor.name}
                      image={act.actor.image}
                      size="sm"
                      className="mt-0.5 shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs leading-relaxed sm:text-sm">
                        <span className="font-medium text-foreground">
                          {act.actor.name}
                        </span>{" "}
                        <span className="text-muted-foreground">{message}</span>
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                        <Badge
                          variant="secondary"
                          className="h-4 px-1.5 text-[10px] font-normal"
                        >
                          {act.board.title}
                        </Badge>
                        <span>·</span>
                        <span>{formatRelativeTime(act.createdAt)}</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Create Board Dialog with Templates */}
      <CreateBoardDialog
        workspaceId={workspaceId}
        open={createOpen}
        onOpenChange={setCreateOpen}
      />

      {/* Invite Member Dialog */}
      {role && canInvite && (
        <InviteMemberDialog
          workspaceId={workspaceId}
          actorRole={role}
          open={inviteOpen}
          onOpenChange={setInviteOpen}
        />
      )}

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
