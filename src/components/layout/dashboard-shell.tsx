"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronRight,
  ChevronsUpDown,
  Columns3,
  FolderKanban,
  LayoutGrid,
  Link2,
  Loader2,
  LogOut,
  Mail,
  Menu,
  Plus,
  Settings,
  User as UserIcon,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/theme-toggle";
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
import { UserAvatar } from "@/components/user-avatar";
import { JoinWorkspaceDialog } from "@/components/workspaces/join-workspace-dialog";
import { signOut } from "@/lib/auth-client";
import { canManageBoards } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import type {
  BoardSummary,
  PendingUserInvitation,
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

export function DashboardShell({
  user,
  initialWorkspaces,
  initialPendingInvitations,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const params = useParams<{ workspaceId?: string; boardId?: string }>();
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
  const [boardTitle, setBoardTitle] = useState("");
  const [boardDescription, setBoardDescription] = useState("");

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

  const createBoardMutation = useMutation({
    mutationFn: async (input: { title: string; description: string }) => {
      const res = await fetch(`/api/workspaces/${activeWorkspaceId}/boards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create board");
      return data.board as { id: string; title: string };
    },
    onSuccess: (board) => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-boards", activeWorkspaceId],
      });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setCreateBoardOpen(false);
      setBoardTitle("");
      setBoardDescription("");
      toast.success(`Board "${board.title}" created`);
      router.push(`/workspaces/${activeWorkspaceId}/boards/${board.id}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  async function handleSignOut() {
    await signOut();
    router.push("/login");
    router.refresh();
  }

  const boards = boardsQuery.data?.boards ?? [];
  const activeRole =
    boardsQuery.data?.currentUserRole ?? activeWorkspace?.role;
  const activeBoard = params?.boardId
    ? boards.find((b) => b.id === params.boardId)
    : undefined;

  const breadcrumbs: Array<{ label: string; href?: string }> = (() => {
    const items: Array<{ label: string; href?: string }> = [
      { label: "Workspaces", href: "/workspaces" },
    ];

    if (pathname === "/profile") {
      items.push({ label: "Profile" });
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

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      {/* Brand + Workspace Switcher */}
      <div className="p-3">
        <Link
          href="/workspaces"
          onClick={() => setMobileOpen(false)}
          className="mb-3 flex items-center gap-2 px-2 text-sm font-semibold tracking-tight"
        >
          <span className="flex size-6 items-center justify-center rounded-md bg-foreground text-background">
            <Columns3 className="size-3.5" />
          </span>
          <span>LinearBoard</span>
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="outline"
                className="w-full justify-between bg-background/80 px-2.5 font-normal"
              />
            }
          >
            <span className="flex min-w-0 items-center gap-2 truncate">
              <span className="flex size-5 shrink-0 items-center justify-center rounded bg-muted text-[11px] font-semibold">
                {activeWorkspace
                  ? activeWorkspace.name.slice(0, 1).toUpperCase()
                  : "W"}
              </span>
              <span className="truncate font-medium">
                {activeWorkspace ? activeWorkspace.name : "All Workspaces"}
              </span>
            </span>
            <ChevronsUpDown className="ml-1 size-3.5 shrink-0 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-60" align="start">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
              {workspaces.map((ws) => (
                <DropdownMenuItem
                  key={ws.id}
                  onClick={() => {
                    setMobileOpen(false);
                    router.push(`/workspaces/${ws.id}`);
                  }}
                >
                  <span className="flex flex-1 items-center justify-between gap-2 truncate">
                    <span className="truncate">{ws.name}</span>
                    <span className="flex items-center gap-1.5">
                      <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                        {ws.role}
                      </Badge>
                      {ws.id === activeWorkspaceId && (
                        <Check className="size-3.5 text-foreground" />
                      )}
                    </span>
                  </span>
                </DropdownMenuItem>
              ))}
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
                setJoinDefaultTab("link");
                setJoinWsOpen(true);
              }}
            >
              <Link2 className="mr-2 size-3.5" />
              Join Workspace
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
      </div>

      <Separator />

      {/* Navigation */}
      <ScrollArea className="flex-1 px-3 py-3">
        {activeWorkspaceId ? (
          <div className="space-y-5">
            <div className="space-y-1">
              <p className="px-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Workspace
              </p>
              <Link
                href={`/workspaces/${activeWorkspaceId}`}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                  pathname === `/workspaces/${activeWorkspaceId}`
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                )}
              >
                <LayoutGrid className="size-4" />
                Overview
              </Link>
              <Link
                href={`/workspaces/${activeWorkspaceId}/members`}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                  pathname === `/workspaces/${activeWorkspaceId}/members`
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                )}
              >
                <Users className="size-4" />
                Members
              </Link>
              <Link
                href={`/workspaces/${activeWorkspaceId}/settings`}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                  pathname === `/workspaces/${activeWorkspaceId}/settings`
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                )}
              >
                <Settings className="size-4" />
                Settings
              </Link>
            </div>

            <Separator />

            <div className="space-y-1">
              <div className="flex items-center justify-between px-2">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Boards
                </p>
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

              {boards.length === 0 ? (
                <p className="px-2 py-1.5 text-xs text-muted-foreground">
                  No boards yet
                </p>
              ) : (
                boards.map((board) => {
                  const isActive = params?.boardId === board.id;
                  return (
                    <Link
                      key={board.id}
                      href={`/workspaces/${activeWorkspaceId}/boards/${board.id}`}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                        isActive
                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <FolderKanban className="size-4 shrink-0" />
                        <span className="truncate">{board.title}</span>
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {board.taskCount}
                      </span>
                    </Link>
                  );
                })
              )}
            </div>

            <Separator />

          </div>
        ) : (
          <div className="space-y-1">
            <div className="flex items-center justify-between px-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                main menu
              </p>
            </div>
            <Link
              href="/workspaces"
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                pathname === "/workspaces"
                  ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
              )}
            >
              <LayoutGrid className="size-4" />
              Workspaces
            </Link>
          </div>
        )}
      </ScrollArea>

      <Separator />

      {/* Bottom User Menu */}
      <div className="flex items-center justify-between gap-2 p-3">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                className="h-auto flex-1 justify-start gap-2.5 px-2 py-1.5 text-left"
              />
            }
          >
            <UserAvatar name={user.name} image={user.image} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">{user.name}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {user.email}
              </p>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-52" align="start" side="top">
            <DropdownMenuItem
              onClick={() => {
                setMobileOpen(false);
                router.push("/profile");
              }}
            >
              <UserIcon className="mr-2 size-3.5" />
              Profile Settings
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
            <DropdownMenuItem
              variant="destructive"
              onClick={handleSignOut}
            >
              <LogOut className="mr-2 size-3.5" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <ThemeToggle />
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-sidebar">
      {/* Desktop Inset Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Main Content Inset Panel */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden lg:py-2 lg:pr-2">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background lg:rounded-xl lg:border lg:border-border/70 lg:shadow-sm">
          {/* Top Navbar with Breadcrumbs */}
          <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-border/70 bg-background/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="lg:hidden"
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
                {sidebarContent}
              </SheetContent>
            </Sheet>

            <nav
              aria-label="Breadcrumb"
              className="hidden md:flex min-w-0 items-center gap-1.5 text-sm "
            >
              <ol className="flex min-w-0 items-center gap-1.5">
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
                          className="max-w-[120px] truncate text-muted-foreground transition-colors hover:text-foreground sm:max-w-[180px]"
                        >
                          {crumb.label}
                        </Link>
                      ) : (
                        <span className="max-w-[160px] truncate font-medium text-foreground sm:max-w-[260px]">
                          {crumb.label}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              variant={pendingInvitations.length > 0 ? "secondary" : "ghost"}
              size="sm"
              className="hidden h-8 gap-1.5 px-2.5 text-xs sm:inline-flex"
              onClick={() => {
                setJoinDefaultTab(
                  pendingInvitations.length > 0 ? "email" : "link"
                );
                setJoinWsOpen(true);
              }}
            >
              {pendingInvitations.length > 0 ? (
                <Mail className="size-3.5" />
              ) : (
                <Link2 className="size-3.5" />
              )}
              <span>
                {pendingInvitations.length > 0 ? "Invites" : "Join"}
              </span>
              {pendingInvitations.length > 0 && (
                <Badge className="h-4 px-1.5 text-[10px]">
                  {pendingInvitations.length}
                </Badge>
              )}
            </Button>

            <ThemeToggle />

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="rounded-full"
                    aria-label="Account menu"
                  />
                }
              >
                <UserAvatar name={user.name} image={user.image} size="sm" />
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-52" align="end">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="font-normal">
                    <p className="truncate text-xs font-medium text-foreground">
                      {user.name}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {user.email}
                    </p>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => router.push("/profile")}>
                  <UserIcon className="mr-2 size-3.5" />
                  Profile Settings
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push("/workspaces")}>
                  <LayoutGrid className="mr-2 size-3.5" />
                  All Workspaces
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={handleSignOut}
                >
                  <LogOut className="mr-2 size-3.5" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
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
      <Dialog open={createBoardOpen} onOpenChange={setCreateBoardOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Board</DialogTitle>
            <DialogDescription>
              Default columns (To Do, In Progress, Review, Done) will be created
              automatically.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (boardTitle.trim().length < 2) {
                toast.error("Board title must be at least 2 characters");
                return;
              }
              createBoardMutation.mutate({
                title: boardTitle.trim(),
                description: boardDescription.trim(),
              });
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="sidebar-board-title">Board Title</Label>
              <Input
                id="sidebar-board-title"
                placeholder="e.g. Q1 Sprint"
                value={boardTitle}
                onChange={(e) => setBoardTitle(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sidebar-board-desc">Description (optional)</Label>
              <Input
                id="sidebar-board-desc"
                placeholder="What is this board tracking?"
                value={boardDescription}
                onChange={(e) => setBoardDescription(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateBoardOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createBoardMutation.isPending}>
                {createBoardMutation.isPending ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Create Board
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <JoinWorkspaceDialog
        open={joinWsOpen}
        onOpenChange={setJoinWsOpen}
        pendingInvitations={pendingInvitations}
        defaultTab={joinDefaultTab}
      />
    </div>
  );
}
