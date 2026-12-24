"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  Columns3,
  FolderKanban,
  LayoutGrid,
  Link2,
  Loader2,
  LogOut,
  Menu,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  User as UserIcon,
  UserCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { GlobalQuickSwitcher } from "@/components/layout/global-quick-switcher";
import { NotificationBell } from "@/components/notifications/notification-bell";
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
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { UserAvatar } from "@/components/user-avatar";
import { CreateBoardDialog } from "@/components/workspaces/create-board-dialog";
import { JoinWorkspaceDialog } from "@/components/workspaces/join-workspace-dialog";
import { signOut } from "@/lib/auth-client";
import { canManageBoards } from "@/lib/rbac";
import {
  getSidebarCollapsedServerSnapshot,
  getSidebarCollapsedSnapshot,
  setSidebarCollapsedPreference,
  subscribeSidebarCollapsed,
} from "@/lib/sidebar-store";
import { cn } from "@/lib/utils";
import {
  getWorkspaceAccent,
  getWorkspaceMonogram,
} from "@/lib/workspace-utils";
import type {
  BoardSummary,
  PendingUserInvitation,
  WorkspaceOverviewPayload,
  WorkspaceSummary,
} from "@/types/kanban";

interface DashboardShellProps {
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
  };
  initialWorkspaces: WorkspaceSummary[];
  initialPendingInvitations: PendingUserInvitation[];
  children: ReactNode;
}

function SidebarTooltip({
  label,
  enabled,
  children,
}: {
  label: string;
  enabled: boolean;
  children: ReactNode;
}) {
  if (!enabled) return <>{children}</>;
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="flex w-full justify-center" />}>
        {children}
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

export function DashboardShell({
  user,
  initialWorkspaces,
  initialPendingInvitations,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const params = useParams<{ workspaceId?: string; boardId?: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [createWsOpen, setCreateWsOpen] = useState(false);
  const [wsName, setWsName] = useState("");
  const [joinWsOpen, setJoinWsOpen] = useState(false);
  const [joinDefaultTab, setJoinDefaultTab] = useState<"link" | "email">(
    "link"
  );
  const [createBoardOpen, setCreateBoardOpen] = useState(false);
  const [boardsExpanded, setBoardsExpanded] = useState(true);
  const [workspacesExpanded, setWorkspacesExpanded] = useState(true);
  const [quickSwitcherOpen, setQuickSwitcherOpen] = useState(false);
  const [editingBoard, setEditingBoard] = useState<BoardSummary | null>(null);
  const [editBoardTitle, setEditBoardTitle] = useState("");
  const [editBoardDesc, setEditBoardDesc] = useState("");
  const [deletingBoard, setDeletingBoard] = useState<BoardSummary | null>(null);

  const sidebarCollapsed = useSyncExternalStore(
    subscribeSidebarCollapsed,
    getSidebarCollapsedSnapshot,
    getSidebarCollapsedServerSnapshot
  );

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsedPreference(!getSidebarCollapsedSnapshot());
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isEditable = Boolean(
        target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.isContentEditable)
      );

      if (
        (e.metaKey || e.ctrlKey) &&
        !e.altKey &&
        !e.shiftKey &&
        e.key.toLowerCase() === "b"
      ) {
        if (isEditable) return;
        e.preventDefault();
        toggleSidebar();
        return;
      }

      if (
        (e.metaKey || e.ctrlKey) &&
        !e.altKey &&
        !e.shiftKey &&
        e.key.toLowerCase() === "k"
      ) {
        // On board pages, KanbanBoardClient owns Cmd+K for its board command palette.
        if (params?.boardId) return;
        e.preventDefault();
        setQuickSwitcherOpen((prev) => !prev);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [params?.boardId, toggleSidebar]);

  const workspacesQuery = useQuery<{
    workspaces: WorkspaceSummary[];
    pendingInvitations: PendingUserInvitation[];
  }>({
    queryKey: ["workspaces"],
    queryFn: async () => {
      const res = await fetch("/api/workspaces");
      if (!res.ok) throw new Error("Failed to load workspaces");
      return res.json();
    },
    initialData: {
      workspaces: initialWorkspaces,
      pendingInvitations: initialPendingInvitations,
    },
    refetchInterval: 8000,
    refetchOnWindowFocus: true,
  });

  const workspaces = workspacesQuery.data?.workspaces ?? initialWorkspaces;
  const pendingInvitations =
    workspacesQuery.data?.pendingInvitations ?? initialPendingInvitations;
  const activeWorkspaceId = params?.workspaceId;
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);

  const boardsQuery = useQuery<{
    currentUserRole: WorkspaceSummary["role"];
    boards: BoardSummary[];
  }>({
    queryKey: ["workspace-boards", activeWorkspaceId],
    queryFn: async () => {
      const res = await fetch(`/api/workspaces/${activeWorkspaceId}/boards`);
      if (!res.ok) throw new Error("Failed to load boards");
      return res.json();
    },
    enabled: Boolean(activeWorkspaceId),
  });

  const overviewQuery = useQuery<WorkspaceOverviewPayload>({
    queryKey: ["workspace-overview", activeWorkspaceId],
    queryFn: async () => {
      const res = await fetch(`/api/workspaces/${activeWorkspaceId}/overview`);
      if (!res.ok) throw new Error("Failed to load workspace overview");
      return res.json();
    },
    enabled: Boolean(activeWorkspaceId),
    staleTime: 10_000,
  });

  const createWorkspaceMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create workspace");
      return data.workspace as WorkspaceSummary;
    },
    onSuccess: (ws) => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setCreateWsOpen(false);
      setWsName("");
      toast.success(`Workspace "${ws.name}" created`);
      router.push(`/workspaces/${ws.id}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateBoardMutation = useMutation({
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
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-boards", activeWorkspaceId],
      });
      queryClient.invalidateQueries({
        queryKey: ["workspace-overview", activeWorkspaceId],
      });
      queryClient.invalidateQueries({ queryKey: ["board", variables.boardId] });
      setEditingBoard(null);
      toast.success("Board updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteBoardMutation = useMutation({
    mutationFn: async (boardId: string) => {
      const res = await fetch(`/api/boards/${boardId}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete board");
      return json;
    },
    onSuccess: (_data, deletedId) => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-boards", activeWorkspaceId],
      });
      queryClient.invalidateQueries({
        queryKey: ["workspace-overview", activeWorkspaceId],
      });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setDeletingBoard(null);
      toast.success("Board deleted");
      if (params?.boardId === deletedId && activeWorkspaceId) {
        router.push(`/workspaces/${activeWorkspaceId}`);
      }
    },
    onError: (err: Error) => toast.error(err.message),
  });

  async function copyBoardLink(boardId: string) {
    if (!activeWorkspaceId) return;
    try {
      const url = `${window.location.origin}/workspaces/${activeWorkspaceId}/boards/${boardId}`;
      await navigator.clipboard.writeText(url);
      toast.success("Board link copied");
    } catch {
      toast.error("Failed to copy link");
    }
  }

  async function handleSignOut() {
    await signOut();
    router.push("/login");
    router.refresh();
  }

  const boards = boardsQuery.data?.boards ?? [];
  const myActiveTaskCount = overviewQuery.data?.stats.myAssignedTasks ?? 0;
  const activeTabParam = searchParams.get("tab");
  const activeRole =
    boardsQuery.data?.currentUserRole ?? activeWorkspace?.role;
  const activeBoard = params?.boardId
    ? boards.find((b) => b.id === params.boardId)
    : undefined;

  const breadcrumbs: Array<{ label: string; href?: string }> = (() => {
    const items: Array<{ label: string; href?: string }> = [
      { label: "Workspaces", href: "/workspaces" },
    ];

    if (pathname === "/settings" || pathname === "/profile") {
      items.push({ label: "Settings" });
      return items;
    }

    if (activeWorkspaceId) {
      const wsLabel = activeWorkspace?.name ?? "Workspace";
      const wsHref = `/workspaces/${activeWorkspaceId}`;

      if (pathname === wsHref) {
        items.push({ label: wsLabel });
      } else {
        items.push({ label: wsLabel, href: wsHref });

        if (pathname === `${wsHref}/members`) {
          items.push({ label: "Members" });
        } else if (pathname === `${wsHref}/settings`) {
          items.push({ label: "Settings" });
        } else if (params?.boardId) {
          items.push({ label: activeBoard?.title ?? "Board" });
        }
      }
      return items;
    }

    // On /workspaces itself, make the single crumb current (non-link)
    return [{ label: "Workspaces" }];
  })();

  function renderSidebarContent(isCollapsed: boolean) {
    return (
      <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
        {/* Brand + Workspace Switcher */}
        <div className={cn("p-3", isCollapsed && "flex flex-col items-center px-2")}>
          <SidebarTooltip label="LinearBoard" enabled={isCollapsed}>
            <Link
              href="/workspaces"
              onClick={() => setMobileOpen(false)}
              className={cn(
                "mb-3 flex items-center gap-2 text-sm font-semibold tracking-tight",
                isCollapsed ? "justify-center px-0" : "px-2"
              )}
            >
              <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-foreground text-background">
                <Columns3 className="size-3.5" />
              </span>
              {!isCollapsed && <span>LinearBoard</span>}
            </Link>
          </SidebarTooltip>

          <DropdownMenu>
            <SidebarTooltip
              label={activeWorkspace ? activeWorkspace.name : "All Workspaces"}
              enabled={isCollapsed}
            >
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline"
                    size={isCollapsed ? "icon" : "default"}
                    className={cn(
                      "bg-background/80 font-normal",
                      isCollapsed
                        ? "size-9 justify-center px-0"
                        : "w-full justify-between px-2.5"
                    )}
                    aria-label="Switch workspace"
                  />
                }
              >
                <span className="flex min-w-0 items-center gap-2 truncate">
                  {activeWorkspace ? (
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded border text-[10px] font-semibold tracking-tight",
                        getWorkspaceAccent(activeWorkspace.id).badgeClass
                      )}
                    >
                      {getWorkspaceMonogram(activeWorkspace.name)}
                    </span>
                  ) : (
                    <span className="flex size-5 shrink-0 items-center justify-center rounded border border-border bg-muted text-muted-foreground">
                      <LayoutGrid className="size-3" />
                    </span>
                  )}
                  {!isCollapsed && (
                    <span className="truncate font-medium">
                      {activeWorkspace ? activeWorkspace.name : "All Workspaces"}
                    </span>
                  )}
                </span>
                {!isCollapsed && (
                  <span className="ml-1 flex shrink-0 items-center gap-1.5">
                    {pendingInvitations.length > 0 && (
                      <span
                        className="size-2 rounded-full bg-blue-500"
                        title={`${pendingInvitations.length} pending invitation${pendingInvitations.length === 1 ? "" : "s"}`}
                      />
                    )}
                    <ChevronsUpDown className="size-3.5 text-muted-foreground" />
                  </span>
                )}
              </DropdownMenuTrigger>
            </SidebarTooltip>
            <DropdownMenuContent
              className="w-64"
              align="start"
              side={isCollapsed ? "right" : "bottom"}
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
                {workspaces.map((ws) => {
                  const accent = getWorkspaceAccent(ws.id);
                  return (
                    <DropdownMenuItem
                      key={ws.id}
                      onClick={() => {
                        setMobileOpen(false);
                        router.push(`/workspaces/${ws.id}`);
                      }}
                    >
                      <span className="flex flex-1 items-center justify-between gap-2 truncate">
                        <span className="flex min-w-0 items-center gap-2 truncate">
                          <span
                            className={cn(
                              "flex size-5 shrink-0 items-center justify-center rounded border text-[10px] font-semibold tracking-tight",
                              accent.badgeClass
                            )}
                          >
                            {getWorkspaceMonogram(ws.name)}
                          </span>
                          <span className="truncate">{ws.name}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          <Badge
                            variant="secondary"
                            className="h-4 px-1.5 text-[10px]"
                          >
                            {ws.role}
                          </Badge>
                          {ws.id === activeWorkspaceId && (
                            <Check className="size-3.5 text-foreground" />
                          )}
                        </span>
                      </span>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  setMobileOpen(false);
                  router.push("/workspaces");
                }}
              >
                <LayoutGrid className="mr-2 size-3.5" />
                All Workspaces
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setMobileOpen(false);
                  setJoinDefaultTab(
                    pendingInvitations.length > 0 ? "email" : "link"
                  );
                  setJoinWsOpen(true);
                }}
              >
                <span className="flex flex-1 items-center justify-between gap-2">
                  <span className="flex items-center">
                    <Link2 className="mr-2 size-3.5" />
                    Join Workspace
                  </span>
                  {pendingInvitations.length > 0 && (
                    <Badge
                      variant="secondary"
                      className="h-4 border-blue-500/30 bg-blue-500/10 px-1.5 text-[10px] tabular-nums text-blue-700 dark:text-blue-300"
                    >
                      {pendingInvitations.length}
                    </Badge>
                  )}
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setMobileOpen(false);
                  setCreateWsOpen(true);
                }}
              >
                <Plus className="mr-2 size-3.5" />
                Create Workspace
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <SidebarTooltip label="Quick Switcher (⌘K)" enabled={isCollapsed}>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setQuickSwitcherOpen(true);
              }}
              aria-label="Open quick switcher"
              className={cn(
                "mt-2 flex items-center rounded-md border border-border/70 bg-background/60 text-xs text-muted-foreground transition-colors hover:border-border hover:bg-background hover:text-foreground",
                isCollapsed
                  ? "size-9 justify-center"
                  : "h-8 w-full justify-between px-2.5"
              )}
            >
              <span className="flex items-center gap-2">
                <Search className="size-3.5 shrink-0" />
                {!isCollapsed && <span>Search...</span>}
              </span>
              {!isCollapsed && (
                <kbd className="rounded border border-border/80 bg-muted/60 px-1 py-0.5 font-mono text-[10px] leading-none text-muted-foreground">
                  ⌘K
                </kbd>
              )}
            </button>
          </SidebarTooltip>
        </div>

        <Separator />

        {/* Navigation */}
        <ScrollArea className={cn("flex-1 py-3", isCollapsed ? "px-2" : "px-3")}>
          {activeWorkspaceId ? (
            <div className={cn("space-y-5", isCollapsed && "space-y-3")}>
              {/* Primary Workspace Navigation */}
              <div className="space-y-1">
                {!isCollapsed && (
                  <p className="px-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Workspace
                  </p>
                )}
                <SidebarTooltip label="Overview" enabled={isCollapsed}>
                  <Link
                    href={`/workspaces/${activeWorkspaceId}`}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center rounded-md text-sm transition-colors",
                      isCollapsed
                        ? "size-9 justify-center"
                        : "gap-2 px-2 py-1.5",
                      pathname === `/workspaces/${activeWorkspaceId}` &&
                        activeTabParam !== "my-tasks"
                        ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                        : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                    )}
                  >
                    <LayoutGrid className="size-4 shrink-0" />
                    {!isCollapsed && <span>Overview</span>}
                  </Link>
                </SidebarTooltip>
                <SidebarTooltip
                  label={
                    myActiveTaskCount > 0
                      ? `My Tasks (${myActiveTaskCount})`
                      : "My Tasks"
                  }
                  enabled={isCollapsed}
                >
                  <Link
                    href={`/workspaces/${activeWorkspaceId}?tab=my-tasks`}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center rounded-md text-sm transition-colors",
                      isCollapsed
                        ? "size-9 justify-center"
                        : "justify-between gap-2 px-2 py-1.5",
                      pathname === `/workspaces/${activeWorkspaceId}` &&
                        activeTabParam === "my-tasks"
                        ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                        : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <UserCheck className="size-4 shrink-0" />
                      {!isCollapsed && <span>My Tasks</span>}
                    </span>
                    {!isCollapsed && myActiveTaskCount > 0 && (
                      <span className="text-[11px] tabular-nums text-muted-foreground">
                        {myActiveTaskCount}
                      </span>
                    )}
                  </Link>
                </SidebarTooltip>
              </div>

              <Separator />

              {/* Boards */}
              <div className="space-y-1">
                {!isCollapsed ? (
                  <div className="flex items-center justify-between px-1">
                    <button
                      type="button"
                      onClick={() => setBoardsExpanded((prev) => !prev)}
                      aria-expanded={boardsExpanded}
                      className="flex items-center gap-1 rounded px-1 py-0.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <ChevronDown
                        className={cn(
                          "size-3 transition-transform duration-150",
                          !boardsExpanded && "-rotate-90"
                        )}
                      />
                      <span>Boards</span>
                      {!boardsExpanded && boards.length > 0 && (
                        <span className="ml-0.5 text-[10px] font-normal tabular-nums text-muted-foreground/80">
                          ({boards.length})
                        </span>
                      )}
                    </button>
                    {activeRole && canManageBoards(activeRole) && (
                      <button
                        type="button"
                        onClick={() => setCreateBoardOpen(true)}
                        className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
                        title="New Board"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    )}
                  </div>
                ) : (
                  activeRole &&
                  canManageBoards(activeRole) && (
                    <SidebarTooltip label="New Board" enabled={isCollapsed}>
                      <button
                        type="button"
                        onClick={() => setCreateBoardOpen(true)}
                        className="flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
                        aria-label="New Board"
                      >
                        <Plus className="size-4" />
                      </button>
                    </SidebarTooltip>
                  )
                )}

                {(isCollapsed || boardsExpanded) &&
                  (boards.length === 0 ? (
                    !isCollapsed && (
                      <p className="px-2 py-1.5 text-xs text-muted-foreground">
                        No boards yet
                      </p>
                    )
                  ) : (
                    boards.map((board) => {
                      const isActive = params?.boardId === board.id;
                      const canManage = Boolean(
                        activeRole && canManageBoards(activeRole)
                      );

                      if (isCollapsed) {
                        return (
                          <SidebarTooltip
                            key={board.id}
                            label={`${board.title} (${board.taskCount})`}
                            enabled={isCollapsed}
                          >
                            <Link
                              href={`/workspaces/${activeWorkspaceId}/boards/${board.id}`}
                              onClick={() => setMobileOpen(false)}
                              className={cn(
                                "flex size-9 items-center justify-center rounded-md text-sm transition-colors",
                                isActive
                                  ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                              )}
                            >
                              <FolderKanban className="size-4 shrink-0" />
                            </Link>
                          </SidebarTooltip>
                        );
                      }

                      return (
                        <div
                          key={board.id}
                          className={cn(
                            "group/board flex items-center rounded-md text-sm transition-colors",
                            isActive
                              ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                              : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                          )}
                        >
                          <Link
                            href={`/workspaces/${activeWorkspaceId}/boards/${board.id}`}
                            onClick={() => setMobileOpen(false)}
                            className="flex min-w-0 flex-1 items-center justify-between gap-2 py-1.5 pl-2 pr-1"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <FolderKanban className="size-4 shrink-0" />
                              <span className="truncate">{board.title}</span>
                            </span>
                            {board.taskCount > 0 && (
                              <span className="text-[11px] tabular-nums text-muted-foreground group-hover/board:hidden">
                                {board.taskCount}
                              </span>
                            )}
                          </Link>

                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <button
                                  type="button"
                                  aria-label={`Options for ${board.title}`}
                                  className="mr-1 flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-sidebar-accent hover:text-foreground focus-visible:opacity-100 group-hover/board:opacity-100 data-[popup-open]:opacity-100"
                                />
                              }
                            >
                              <MoreHorizontal className="size-3.5" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" side="right">
                              <DropdownMenuItem
                                onClick={() => copyBoardLink(board.id)}
                              >
                                <Link2 className="mr-2 size-3.5" />
                                Copy Link
                              </DropdownMenuItem>
                              {canManage && (
                                <>
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setEditingBoard(board);
                                      setEditBoardTitle(board.title);
                                      setEditBoardDesc(board.description ?? "");
                                    }}
                                  >
                                    <Pencil className="mr-2 size-3.5" />
                                    Edit Board
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    variant="destructive"
                                    onClick={() => setDeletingBoard(board)}
                                  >
                                    <Trash2 className="mr-2 size-3.5" />
                                    Delete Board
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      );
                    })
                  ))}
              </div>

              <Separator />

              {/* Workspace Management */}
              <div className="space-y-1">
                {!isCollapsed && (
                  <p className="px-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Manage
                  </p>
                )}
                <SidebarTooltip label="Members" enabled={isCollapsed}>
                  <Link
                    href={`/workspaces/${activeWorkspaceId}/members`}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center rounded-md text-sm transition-colors",
                      isCollapsed
                        ? "size-9 justify-center"
                        : "gap-2 px-2 py-1.5",
                      pathname === `/workspaces/${activeWorkspaceId}/members`
                        ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                        : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                    )}
                  >
                    <Users className="size-4 shrink-0" />
                    {!isCollapsed && <span>Members</span>}
                  </Link>
                </SidebarTooltip>
                <SidebarTooltip
                  label="Workspace Settings"
                  enabled={isCollapsed}
                >
                  <Link
                    href={`/workspaces/${activeWorkspaceId}/settings`}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center rounded-md text-sm transition-colors",
                      isCollapsed
                        ? "size-9 justify-center"
                        : "gap-2 px-2 py-1.5",
                      pathname === `/workspaces/${activeWorkspaceId}/settings`
                        ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                        : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                    )}
                  >
                    <Settings className="size-4 shrink-0" />
                    {!isCollapsed && <span>Workspace Settings</span>}
                  </Link>
                </SidebarTooltip>
              </div>
            </div>
          ) : (
            <div className={cn("space-y-5", isCollapsed && "space-y-3")}>
              <div className="space-y-1">
                {!isCollapsed && (
                  <div className="flex items-center justify-between px-2">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      Main Menu
                    </p>
                  </div>
                )}
                <SidebarTooltip label="Workspaces" enabled={isCollapsed}>
                  <Link
                    href="/workspaces"
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center rounded-md text-sm transition-colors",
                      isCollapsed
                        ? "size-9 justify-center"
                        : "justify-between gap-2 px-2 py-1.5",
                      pathname === "/workspaces"
                        ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                        : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <LayoutGrid className="size-4 shrink-0" />
                      {!isCollapsed && <span>Workspaces</span>}
                    </span>
                    {!isCollapsed && pendingInvitations.length > 0 && (
                      <Badge
                        variant="secondary"
                        className="h-4 border-blue-500/30 bg-blue-500/10 px-1.5 text-[10px] tabular-nums text-blue-700 dark:text-blue-300"
                      >
                        {pendingInvitations.length}
                      </Badge>
                    )}
                  </Link>
                </SidebarTooltip>
              </div>

              {workspaces.length > 0 && (
                <>
                  <Separator />

                  <div className="space-y-1">
                    {!isCollapsed ? (
                      <div className="flex items-center justify-between px-1">
                        <button
                          type="button"
                          onClick={() => setWorkspacesExpanded((prev) => !prev)}
                          aria-expanded={workspacesExpanded}
                          className="flex items-center gap-1 rounded px-1 py-0.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
                        >
                          <ChevronDown
                            className={cn(
                              "size-3 transition-transform duration-150",
                              !workspacesExpanded && "-rotate-90"
                            )}
                          />
                          <span>Your Workspaces</span>
                          {!workspacesExpanded && workspaces.length > 0 && (
                            <span className="ml-0.5 text-[10px] font-normal tabular-nums text-muted-foreground/80">
                              ({workspaces.length})
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCreateWsOpen(true)}
                          className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
                          title="New Workspace"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                    ) : (
                      <SidebarTooltip
                        label="New Workspace"
                        enabled={isCollapsed}
                      >
                        <button
                          type="button"
                          onClick={() => setCreateWsOpen(true)}
                          className="flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
                          aria-label="New Workspace"
                        >
                          <Plus className="size-4" />
                        </button>
                      </SidebarTooltip>
                    )}

                    {(isCollapsed || workspacesExpanded) &&
                      workspaces.map((ws) => {
                        const accent = getWorkspaceAccent(ws.id);
                        const monogram = getWorkspaceMonogram(ws.name);
                        return (
                          <SidebarTooltip
                            key={ws.id}
                            label={`${ws.name} (${ws.boardCount} ${ws.boardCount === 1 ? "board" : "boards"})`}
                            enabled={isCollapsed}
                          >
                            <Link
                              href={`/workspaces/${ws.id}`}
                              onClick={() => setMobileOpen(false)}
                              className={cn(
                                "flex items-center rounded-md text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground",
                                isCollapsed
                                  ? "size-9 justify-center"
                                  : "justify-between gap-2 px-2 py-1.5"
                              )}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span
                                  className={cn(
                                    "flex shrink-0 items-center justify-center rounded border font-semibold tracking-tight",
                                    isCollapsed
                                      ? "size-6 text-[10px]"
                                      : "size-5 text-[10px]",
                                    accent.badgeClass
                                  )}
                                >
                                  {monogram}
                                </span>
                                {!isCollapsed && (
                                  <span className="truncate">{ws.name}</span>
                                )}
                              </span>
                              {!isCollapsed && ws.boardCount > 0 && (
                                <span className="text-[11px] tabular-nums text-muted-foreground">
                                  {ws.boardCount}
                                </span>
                              )}
                            </Link>
                          </SidebarTooltip>
                        );
                      })}
                  </div>
                </>
              )}
            </div>
          )}
        </ScrollArea>

        <Separator />

        {/* Bottom User Menu */}
        <div
          className={cn(
            "flex items-center gap-1.5 p-3",
            isCollapsed ? "flex-col px-2" : "justify-between"
          )}
        >
          <DropdownMenu>
            <SidebarTooltip label={user.name} enabled={isCollapsed}>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    className={cn(
                      "h-auto min-w-0 text-left",
                      isCollapsed
                        ? "size-9 justify-center p-0"
                        : "flex-1 justify-start gap-2.5 px-2 py-1.5"
                    )}
                    aria-label="User menu"
                  />
                }
              >
                <UserAvatar name={user.name} image={user.image} size="sm" />
                {!isCollapsed && (
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">{user.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {user.email}
                    </p>
                  </div>
                )}
              </DropdownMenuTrigger>
            </SidebarTooltip>
            <DropdownMenuContent
              className="w-52"
              align={isCollapsed ? "end" : "start"}
              side={isCollapsed ? "right" : "top"}
            >
              <DropdownMenuItem
                onClick={() => {
                  setMobileOpen(false);
                  router.push("/settings");
                }}
              >
                <UserIcon className="mr-2 size-3.5" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setMobileOpen(false);
                  router.push("/workspaces");
                }}
              >
                <LayoutGrid className="mr-2 size-3.5" />
                All Workspaces
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
                <LogOut className="mr-2 size-3.5" />
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <div
            className={cn(
              "flex shrink-0 items-center gap-0.5",
              isCollapsed && "flex-col gap-1"
            )}
          >
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    nativeButton={false}
                    className={cn(
                      "text-muted-foreground hover:text-foreground",
                      pathname === "/settings" &&
                        "bg-sidebar-accent text-sidebar-accent-foreground"
                    )}
                    render={
                      <Link
                        href="/settings"
                        onClick={() => setMobileOpen(false)}
                        aria-label="Settings"
                      />
                    }
                  />
                }
              >
                <Settings className="size-4" />
              </TooltipTrigger>
              <TooltipContent
                side={isCollapsed ? "right" : "top"}
                sideOffset={6}
              >
                Settings
              </TooltipContent>
            </Tooltip>
          </div>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider delay={150}>
      <div className="flex h-screen overflow-hidden bg-sidebar">
        {/* Desktop Inset Sidebar */}
        <aside
          className={cn(
            "hidden shrink-0 transition-[width] duration-200 ease-out lg:block",
            sidebarCollapsed ? "w-16" : "w-64"
          )}
        >
          {renderSidebarContent(sidebarCollapsed)}
        </aside>

        {/* Main Content Inset Panel */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden lg:py-2.5 lg:pr-2.5">
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background lg:rounded-xl lg:border lg:border-border/70 lg:shadow-sm">
            {/* Top Navbar with Breadcrumbs */}
            <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-border/70 bg-background/95 px-2 backdrop-blur-sm sm:px-3">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                  <SheetTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="shrink-0 lg:hidden"
                      />
                    }
                  >
                    <Menu className="size-4" />
                    <span className="sr-only">Open navigation</span>
                  </SheetTrigger>
                  <SheetContent
                    side="left"
                    className="w-64 p-0"
                    showCloseButton={false}
                  >
                    {renderSidebarContent(false)}
                  </SheetContent>
                </Sheet>

                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={toggleSidebar}
                        className="hidden shrink-0 text-muted-foreground hover:text-foreground lg:inline-flex"
                        aria-label={
                          sidebarCollapsed
                            ? "Expand sidebar"
                            : "Collapse sidebar"
                        }
                      />
                    }
                  >
                    {sidebarCollapsed ? (
                      <PanelLeftOpen className="size-4" />
                    ) : (
                      <PanelLeftClose className="size-4" />
                    )}
                  </TooltipTrigger>
                  <TooltipContent side="bottom" sideOffset={6}>
                    {sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}{" "}
                    <kbd className="ml-1 rounded bg-background/20 px-1 py-0.5 font-mono text-[10px]">
                      ⌘B
                    </kbd>
                  </TooltipContent>
                </Tooltip>

                <div className="hidden h-4 w-px bg-border/80 lg:block" />

                <nav
                  aria-label="Breadcrumb"
                  className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto text-sm no-scrollbar"
                >
              <ol className="flex min-w-0 items-center gap-1.5 whitespace-nowrap">
                {breadcrumbs.map((crumb, index) => {
                  const isLast = index === breadcrumbs.length - 1;
                  return (
                    <li
                      key={`${crumb.label}-${index}`}
                      className="flex min-w-0 items-center gap-1.5"
                    >
                      {index > 0 && (
                        <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/60" />
                      )}
                      {crumb.href && !isLast ? (
                        <Link
                          href={crumb.href}
                          className="max-w-[110px] truncate text-muted-foreground transition-colors hover:text-foreground sm:max-w-[180px]"
                        >
                          {crumb.label}
                        </Link>
                      ) : (
                        <span className="max-w-[150px] truncate font-medium text-foreground sm:max-w-[260px]">
                          {crumb.label}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
              
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <NotificationBell />
          </div>
        </header>

          <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            {children}
          </main>
        </div>
      </div>

      {/* Create Workspace Dialog */}
      <Dialog open={createWsOpen} onOpenChange={setCreateWsOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Workspace</DialogTitle>
            <DialogDescription>
              Workspaces hold your team&apos;s boards, members, and permissions.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (wsName.trim().length < 2) {
                toast.error("Workspace name must be at least 2 characters");
                return;
              }
              createWorkspaceMutation.mutate(wsName.trim());
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="sidebar-ws-name">Workspace Name</Label>
              <Input
                id="sidebar-ws-name"
                placeholder="e.g. Acme Engineering"
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateWsOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createWorkspaceMutation.isPending}
              >
                {createWorkspaceMutation.isPending ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Create
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Board Dialog */}
      {activeWorkspaceId && (
        <CreateBoardDialog
          workspaceId={activeWorkspaceId}
          open={createBoardOpen}
          onOpenChange={setCreateBoardOpen}
        />
      )}

      {/* Edit Board Dialog (from Sidebar) */}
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
              if (editBoardTitle.trim().length < 2) {
                toast.error("Board title must be at least 2 characters");
                return;
              }
              updateBoardMutation.mutate({
                boardId: editingBoard.id,
                title: editBoardTitle.trim(),
                description: editBoardDesc.trim(),
              });
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="sidebar-edit-board-title">Title</Label>
              <Input
                id="sidebar-edit-board-title"
                value={editBoardTitle}
                onChange={(e) => setEditBoardTitle(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sidebar-edit-board-desc">Description</Label>
              <Textarea
                id="sidebar-edit-board-desc"
                rows={3}
                value={editBoardDesc}
                onChange={(e) => setEditBoardDesc(e.target.value)}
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
              <Button type="submit" disabled={updateBoardMutation.isPending}>
                {updateBoardMutation.isPending ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Board AlertDialog (from Sidebar) */}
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
                deletingBoard && deleteBoardMutation.mutate(deletingBoard.id)
              }
            >
              Delete Board
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <JoinWorkspaceDialog
        open={joinWsOpen}
        onOpenChange={setJoinWsOpen}
        pendingInvitations={pendingInvitations}
        defaultTab={joinDefaultTab}
      />
      <GlobalQuickSwitcher
        open={quickSwitcherOpen}
        onOpenChange={setQuickSwitcherOpen}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        boards={boards}
        canCreateBoard={Boolean(activeRole && canManageBoards(activeRole))}
        onCreateBoard={() => setCreateBoardOpen(true)}
        onCreateWorkspace={() => setCreateWsOpen(true)}
        onJoinWorkspace={() => {
          setJoinDefaultTab(pendingInvitations.length > 0 ? "email" : "link");
          setJoinWsOpen(true);
        }}
      />
      </div>
    </TooltipProvider>
  );
}
