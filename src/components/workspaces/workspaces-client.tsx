"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  FolderKanban,
  Link2,
  Loader2,
  Mail,
  Plus,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { JoinWorkspaceDialog } from "@/components/workspaces/join-workspace-dialog";
import type { PendingUserInvitation, WorkspaceSummary } from "@/types/kanban";

export function WorkspacesClient() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [name, setName] = useState("");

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

  const workspaces = data?.workspaces ?? [];
  const pendingInvitations = data?.pendingInvitations ?? [];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 p-6 sm:p-8">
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

      {pendingInvitations.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            Pending Invitations
          </h2>
          <div className="grid gap-3">
            {pendingInvitations.map((inv) => (
              <Card
                key={inv.id}
                className="border-border/80 bg-muted/30"
              >
                <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
                      <Mail className="size-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{inv.workspace.name}</p>
                        <Badge variant="secondary">{inv.role}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Invited by {inv.invitedBy.name} ({inv.invitedBy.email})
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
            ))}
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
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
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workspaces.map((ws) => (
            <Card
              key={ws.id}
              className="group flex flex-col justify-between border-border/80 transition-colors hover:border-foreground/30"
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="truncate text-base">{ws.name}</CardTitle>
                  <Badge variant="secondary">{ws.role}</Badge>
                </div>
                <CardDescription className="flex items-center gap-4 pt-1 text-xs">
                  <span className="flex items-center gap-1">
                    <FolderKanban className="size-3.5" />
                    {ws.boardCount} {ws.boardCount === 1 ? "board" : "boards"}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="size-3.5" />
                    {ws.memberCount}{" "}
                    {ws.memberCount === 1 ? "member" : "members"}
                  </span>
                </CardDescription>
              </CardHeader>
              <CardFooter className="border-t border-border/60 pt-3">
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto"
                  nativeButton={false}
                  render={<Link href={`/workspaces/${ws.id}`} />}
                >
                  Open
                  <ArrowRight className="ml-1.5 size-3.5" />
                </Button>
              </CardFooter>
            </Card>
          ))}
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
