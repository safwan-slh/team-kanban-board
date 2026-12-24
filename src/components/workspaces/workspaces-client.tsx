"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpDown,
  Clock,
  FolderKanban,
  Link2,
  Loader2,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { JoinWorkspaceDialog } from "@/components/workspaces/join-workspace-dialog";
import { formatRelativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  filterAndSortWorkspaces,
  getWorkspaceAccent,
  getWorkspaceMonogram,
  type WorkspaceRoleFilter,
  type WorkspaceSortOption,
} from "@/lib/workspace-utils";
import type { PendingUserInvitation, WorkspaceSummary } from "@/types/kanban";

const ROLE_FILTERS: Array<{ value: WorkspaceRoleFilter; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "OWNER", label: "Owner" },
  { value: "ADMIN", label: "Admin" },
  { value: "MEMBER", label: "Member" },
];

const SORT_LABELS: Record<WorkspaceSortOption, string> = {
  updated: "Recently Updated",
  name: "Name (A–Z)",
  boards: "Most Boards",
  members: "Most Members",
};

export function WorkspacesClient() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [name, setName] = useState("");

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<WorkspaceRoleFilter>("ALL");
  const [sortBy, setSortBy] = useState<WorkspaceSortOption>("updated");

  const { data, isLoading } = useQuery<{
    workspaces: WorkspaceSummary[];
    pendingInvitations: PendingUserInvitation[];
  }>({
    queryKey: ["workspaces"],
    queryFn: async () => {
      const res = await fetch("/api/workspaces");
      if (!res.ok) throw new Error("Failed to load workspaces");
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (wsName: string) => {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: wsName }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create workspace");
      return json.workspace as WorkspaceSummary;
    },
    onSuccess: (ws) => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setOpen(false);
      setName("");
      toast.success(`Workspace "${ws.name}" created`);
      router.push(`/workspaces/${ws.id}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const acceptInviteMutation = useMutation({
    mutationFn: async (token: string) => {
      const res = await fetch(`/api/invitations/${token}`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to accept invite");
      return json as { workspaceId: string };
    },
    onSuccess: ({ workspaceId }) => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      toast.success("Joined workspace!");
      router.push(`/workspaces/${workspaceId}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const declineInviteMutation = useMutation({
    mutationFn: async (token: string) => {
      const res = await fetch(`/api/invitations/${token}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to decline invite");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      toast.success("Invitation declined");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const workspaces = useMemo(() => data?.workspaces ?? [], [data?.workspaces]);
  const pendingInvitations = useMemo(
    () => data?.pendingInvitations ?? [],
    [data?.pendingInvitations]
  );

  const roleCounts = useMemo(() => {
    const counts: Record<WorkspaceRoleFilter, number> = {
      ALL: workspaces.length,
      OWNER: 0,
      ADMIN: 0,
      MEMBER: 0,
    };
    for (const ws of workspaces) {
      counts[ws.role] += 1;
    }
    return counts;
  }, [workspaces]);

  const filteredWorkspaces = useMemo(
    () =>
      filterAndSortWorkspaces(workspaces, {
        search,
        role: roleFilter,
        sort: sortBy,
      }),
    [workspaces, search, roleFilter, sortBy]
  );

  const hasActiveFilters = search.trim().length > 0 || roleFilter !== "ALL";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-6 sm:p-8">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Workspaces</h1>
          <p className="text-sm text-muted-foreground">
            Select a workspace or create a new one for your team.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setJoinOpen(true)}>
            <Link2 className="mr-1.5 size-4" />
            Join Workspace
          </Button>
          <Button onClick={() => setOpen(true)}>
            <Plus className="mr-1.5 size-4" />
            New Workspace
          </Button>
        </div>
      </div>

      {/* Pending Invitations */}
      {pendingInvitations.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            Pending Invitations
          </h2>
          <div className="grid gap-3">
            {pendingInvitations.map((inv) => {
              const accent = getWorkspaceAccent(inv.workspace.id);
              return (
                <Card
                  key={inv.id}
                  className="border-border/80 bg-muted/30 py-0"
                >
                  <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold",
                          accent.badgeClass
                        )}
                      >
                        {getWorkspaceMonogram(inv.workspace.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-medium">
                            {inv.workspace.name}
                          </p>
                          <Badge variant="secondary">{inv.role}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Invited by {inv.invitedBy.name} ({inv.invitedBy.email}
                          )
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive"
                        disabled={
                          declineInviteMutation.isPending ||
                          acceptInviteMutation.isPending
                        }
                        onClick={() => declineInviteMutation.mutate(inv.token)}
                      >
                        <X className="mr-1 size-3.5" />
                        Decline
                      </Button>
                      <Button
                        size="sm"
                        disabled={
                          acceptInviteMutation.isPending ||
                          declineInviteMutation.isPending
                        }
                        onClick={() => acceptInviteMutation.mutate(inv.token)}
                      >
                        {acceptInviteMutation.isPending ? (
                          <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                        ) : null}
                        Accept &amp; Join
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Search, Role Filter & Sort Toolbar */}
      {!isLoading && workspaces.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search workspaces..."
                aria-label="Search workspaces"
                className="h-8 pl-8 pr-7 text-sm"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {ROLE_FILTERS.map((filter) => {
                const active = roleFilter === filter.value;
                const count = roleCounts[filter.value];
                return (
                  <button
                    key={filter.value}
                    type="button"
                    onClick={() => setRoleFilter(filter.value)}
                    className={cn(
                      "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors",
                      active
                        ? "bg-foreground text-background"
                        : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {filter.label}
                    <span
                      className={cn(
                        "tabular-nums text-[10px]",
                        active
                          ? "text-background/80"
                          : "text-muted-foreground/80"
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={sortBy}
              onValueChange={(value) => {
                if (value) setSortBy(value as WorkspaceSortOption);
              }}
            >
              <SelectTrigger
                size="default"
                aria-label="Sort workspaces"
                className="w-full sm:w-[175px]"
              >
                <span className="flex items-center gap-1.5 truncate text-xs">
                  <ArrowUpDown className="size-3.5 text-muted-foreground" />
                  {SORT_LABELS[sortBy]}
                </span>
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="updated">Recently Updated</SelectItem>
                <SelectItem value="name">Name (A–Z)</SelectItem>
                <SelectItem value="boards">Most Boards</SelectItem>
                <SelectItem value="members">Most Members</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* Workspaces Grid */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-xl" />
          ))}
        </div>
      ) : workspaces.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <p className="font-medium">No workspaces yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Create your first workspace to start organizing boards and tasks.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Button variant="outline" onClick={() => setJoinOpen(true)}>
                <Link2 className="mr-1.5 size-4" />
                Join via Invite Link
              </Button>
              <Button onClick={() => setOpen(true)}>
                <Plus className="mr-1.5 size-4" />
                Create Workspace
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : filteredWorkspaces.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Search className="mb-2.5 size-6 text-muted-foreground" />
            <p className="font-medium">No matching workspaces</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your search query or role filter.
            </p>
            {hasActiveFilters && (
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setSearch("");
                  setRoleFilter("ALL");
                }}
              >
                Clear filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredWorkspaces.map((ws) => {
            const accent = getWorkspaceAccent(ws.id);
            const monogram = getWorkspaceMonogram(ws.name);
            const updatedLabel = formatRelativeTime(
              ws.updatedAt ?? ws.createdAt
            );

            return (
              <Link
                key={ws.id}
                href={`/workspaces/${ws.id}`}
                className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Card className="flex h-full flex-col justify-between border-border/80 transition-all hover:border-foreground/30 hover:shadow-sm">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={cn(
                            "flex size-9 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold tracking-tight",
                            accent.badgeClass
                          )}
                        >
                          {monogram}
                        </div>
                        <div className="min-w-0">
                          <CardTitle className="truncate text-base group-hover:text-foreground">
                            {ws.name}
                          </CardTitle>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                            <Clock className="size-3" />
                            Updated {updatedLabel}
                          </p>
                        </div>
                      </div>
                      <Badge variant="secondary" className="shrink-0 text-[10px]">
                        {ws.role}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardFooter className="flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                    <CardDescription className="flex items-center gap-3.5 text-xs">
                      <span className="flex items-center gap-1">
                        <FolderKanban className="size-3.5" />
                        {ws.boardCount}{" "}
                        {ws.boardCount === 1 ? "board" : "boards"}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="size-3.5" />
                        {ws.memberCount}{" "}
                        {ws.memberCount === 1 ? "member" : "members"}
                      </span>
                    </CardDescription>
                    <span className="inline-flex items-center gap-1 font-medium text-foreground/80 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground">
                      Open
                      <ArrowRight className="size-3.5" />
                    </span>
                  </CardFooter>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Workspace</DialogTitle>
            <DialogDescription>
              Give your new workspace a clear name for your team.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim().length < 2) {
                toast.error("Workspace name must be at least 2 characters");
                return;
              }
              createMutation.mutate(name.trim());
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="new-ws-name">Workspace Name</Label>
              <Input
                id="new-ws-name"
                placeholder="e.g. Design Systems"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Create Workspace
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <JoinWorkspaceDialog
        open={joinOpen}
        onOpenChange={setJoinOpen}
        pendingInvitations={pendingInvitations}
        defaultTab="link"
      />
    </div>
  );
}
