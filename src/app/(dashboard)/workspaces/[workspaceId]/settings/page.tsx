"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRightLeft,
  Loader2,
  LogOut,
  Save,
  Trash2,
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import type { WorkspaceRole } from "@/generated/prisma/enums";
import {
  canDeleteWorkspace,
  canEditWorkspace,
  canLeaveWorkspace,
  canTransferOwnership,
} from "@/lib/rbac";
import type { WorkspaceMemberItem } from "@/types/kanban";

export default function WorkspaceSettingsPage() {
  const params = useParams<{ workspaceId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const workspaceId = params.workspaceId;

  const [name, setName] = useState("");
  const [transferMemberId, setTransferMemberId] = useState<string>("");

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

  const membersQuery = useQuery<{
    currentUserId: string;
    currentUserRole: WorkspaceRole;
    members: WorkspaceMemberItem[];
  }>({
    queryKey: ["workspace-members", workspaceId],
    queryFn: async () => {
      const res = await fetch(`/api/workspaces/${workspaceId}/members`);
      if (!res.ok) throw new Error("Failed to load members");
      return res.json();
    },
  });

  useEffect(() => {
    if (wsQuery.data?.workspace.name) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setName(wsQuery.data.workspace.name);
    }
  }, [wsQuery.data?.workspace.name]);

  const renameMutation = useMutation({
    mutationFn: async (nextName: string) => {
      const res = await fetch(`/api/workspaces/${workspaceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nextName }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update workspace");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      toast.success("Workspace updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const transferMutation = useMutation({
    mutationFn: async (targetMemberId: string) => {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/transfer-ownership`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ targetMemberId }),
        }
      );
      const json = await res.json();
      if (!res.ok)
        throw new Error(json.error || "Failed to transfer ownership");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace", workspaceId] });
      queryClient.invalidateQueries({
        queryKey: ["workspace-members", workspaceId],
      });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setTransferMemberId("");
      toast.success("Ownership transferred");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const leaveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/workspaces/${workspaceId}/leave`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to leave workspace");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      toast.success("You left the workspace");
      router.push("/workspaces");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/workspaces/${workspaceId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete workspace");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      toast.success("Workspace deleted");
      router.push("/workspaces");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (wsQuery.isLoading || membersQuery.isLoading || !wsQuery.data) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-6 p-6 sm:p-8">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    );
  }

  const workspace = wsQuery.data.workspace;
  const role = workspace.role;
  const trimmedName = name.trim();
  const hasNameChanged = trimmedName !== workspace.name.trim();
  const canSaveName =
    hasNameChanged && trimmedName.length >= 2 && !renameMutation.isPending;
  const members = membersQuery.data?.members ?? [];
  const currentUserId = membersQuery.data?.currentUserId;
  const transferCandidates = members.filter((m) => m.userId !== currentUserId);
  const selectedCandidate = transferCandidates.find(
    (c) => c.id === transferMemberId
  );

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 p-6 sm:p-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Workspace Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure workspace details, ownership, and membership status.
        </p>
      </div>

      {/* General Settings */}
      <Card className="border-border/80">
        <CardHeader>
          <CardTitle className="text-base">General</CardTitle>
          <CardDescription>
            {canEditWorkspace(role)
              ? "Rename your workspace across all team views."
              : "Only workspace owners and admins can edit workspace details."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!hasNameChanged) return;
              if (trimmedName.length < 2) {
                toast.error("Workspace name must be at least 2 characters");
                return;
              }
              renameMutation.mutate(trimmedName);
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="ws-settings-name">Workspace Name</Label>
              <Input
                id="ws-settings-name"
                value={name}
                disabled={!canEditWorkspace(role)}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            {canEditWorkspace(role) && (
              <div className="flex justify-end">
                <Button type="submit" disabled={!canSaveName}>
                  {renameMutation.isPending ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 size-4" />
                  )}
                  Save Name
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Transfer Ownership */}
      {canTransferOwnership(role) && (
        <Card className="border-border/80">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ArrowRightLeft className="size-4" />
              Transfer Ownership
            </CardTitle>
            <CardDescription>
              Promote another member to OWNER. Your role will become ADMIN.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {transferCandidates.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Invite another team member before transferring ownership.
              </p>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Select
                  value={transferMemberId}
                  onValueChange={(v) => v && setTransferMemberId(v)}
                >
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Select new owner...">
                      <span>
                        {selectedCandidate
                          ? `${selectedCandidate.user.name} (${selectedCandidate.role})`
                          : "Select new owner..."}
                      </span>
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {transferCandidates.map((candidate) => (
                      <SelectItem key={candidate.id} value={candidate.id}>
                        {candidate.user.name} ({candidate.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <AlertDialog>
                  <AlertDialogTrigger
                    render={
                      <Button
                        variant="outline"
                        disabled={!transferMemberId || transferMutation.isPending}
                      />
                    }
                  >
                    Transfer Ownership
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        Transfer workspace ownership?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        {selectedCandidate?.user.name} will become the new OWNER
                        with full delete and permission control, and your role
                        will be changed to ADMIN.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() =>
                          transferMemberId &&
                          transferMutation.mutate(transferMemberId)
                        }
                      >
                        Confirm Transfer
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Danger Zone */}
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-destructive">
            <AlertTriangle className="size-4" />
            Danger Zone
          </CardTitle>
          <CardDescription>
            Irreversible actions affecting your membership or this workspace.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium">Leave Workspace</p>
              <p className="text-xs text-muted-foreground">
                {canLeaveWorkspace(role)
                  ? "Remove yourself from this workspace and its boards."
                  : "Owners must transfer ownership before leaving the workspace."}
              </p>
            </div>
            <AlertDialog>
              <AlertDialogTrigger
                render={
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!canLeaveWorkspace(role) || leaveMutation.isPending}
                  />
                }
              >
                <LogOut className="mr-1.5 size-3.5" />
                Leave
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Leave {workspace.name}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    You will lose access unless an owner or admin invites you
                    again.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onClick={() => leaveMutation.mutate()}
                  >
                    Leave Workspace
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>

          {canDeleteWorkspace(role) && (
            <div className="flex flex-col gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-destructive">
                  Delete Workspace
                </p>
                <p className="text-xs text-muted-foreground">
                  Permanently delete this workspace, all boards, tasks, and
                  comments.
                </p>
              </div>
              <AlertDialog>
                <AlertDialogTrigger
                  render={
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={deleteMutation.isPending}
                    />
                  }
                >
                  <Trash2 className="mr-1.5 size-3.5" />
                  Delete
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Delete &quot;{workspace.name}&quot;?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      This action cannot be undone. Every board, column, task,
                      comment, and invitation in this workspace will be
                      permanently deleted.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      variant="destructive"
                      onClick={() => deleteMutation.mutate()}
                    >
                      Delete Workspace
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
