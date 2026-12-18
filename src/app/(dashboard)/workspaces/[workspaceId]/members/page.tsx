"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Copy,
  Link2,
  Loader2,
  Mail,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useParams } from "next/navigation";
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
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserAvatar } from "@/components/user-avatar";
import type { WorkspaceRole } from "@/generated/prisma/enums";
import {
  canChangeMemberRole,
  canInviteMembers,
  canInviteWithRole,
  canRemoveMember,
} from "@/lib/rbac";
import type {
  WorkspaceInvitationItem,
  WorkspaceMemberItem,
} from "@/types/kanban";

interface MembersResponse {
  currentUserId: string;
  currentUserRole: WorkspaceRole;
  members: WorkspaceMemberItem[];
  invitations: WorkspaceInvitationItem[];
}

export default function WorkspaceMembersPage() {
  const params = useParams<{ workspaceId: string }>();
  const queryClient = useQueryClient();
  const workspaceId = params.workspaceId;

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteTab, setInviteTab] = useState<"link" | "email">("link");
  const [inviteRole, setInviteRole] = useState<"ADMIN" | "MEMBER">("MEMBER");
  const [inviteEmail, setInviteEmail] = useState("");
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [removingMember, setRemovingMember] =
    useState<WorkspaceMemberItem | null>(null);

  const membersQuery = useQuery<MembersResponse>({
    queryKey: ["workspace-members", workspaceId],
    queryFn: async () => {
      const res = await fetch(`/api/workspaces/${workspaceId}/members`);
      if (!res.ok) throw new Error("Failed to load members");
      return res.json();
    },
  });

  const createInviteMutation = useMutation({
    mutationFn: async (input: { role: "ADMIN" | "MEMBER"; email?: string }) => {
      const res = await fetch(`/api/workspaces/${workspaceId}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create invitation");
      return json.invitation as WorkspaceInvitationItem;
    },
    onSuccess: (inv) => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-members", workspaceId],
      });
      const url = `${window.location.origin}/invite/${inv.token}`;
      setGeneratedLink(url);
      setGeneratedToken(inv.token);
      setInviteEmail("");
      toast.success(
        inv.email
          ? `Invitation created for ${inv.email}`
          : "Invite link generated"
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const revokeInviteMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/invitations/${invitationId}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to revoke invitation");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-members", workspaceId],
      });
      toast.success("Invitation revoked");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const changeRoleMutation = useMutation({
    mutationFn: async (input: {
      memberId: string;
      role: "ADMIN" | "MEMBER";
    }) => {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/members/${input.memberId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: input.role }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update role");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-members", workspaceId],
      });
      toast.success("Member role updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const removeMemberMutation = useMutation({
    mutationFn: async (memberId: string) => {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/members/${memberId}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to remove member");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-members", workspaceId],
      });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setRemovingMember(null);
      toast.success("Member removed from workspace");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  async function copyUrl(url: string, key: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(key);
      toast.success("Invite link copied to clipboard");
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error("Failed to copy link");
    }
  }

  if (membersQuery.isLoading || !membersQuery.data) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-6 p-6 sm:p-8">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  const { currentUserId, currentUserRole, members, invitations } =
    membersQuery.data;
  const canInvite = canInviteMembers(currentUserRole);
  const canInviteAdmin = canInviteWithRole(currentUserRole, "ADMIN");

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-6 sm:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
          <p className="text-sm text-muted-foreground">
            Manage workspace collaborators, roles, and active invitations.
          </p>
        </div>

        {canInvite && (
          <Button
            size="sm"
            onClick={() => {
              setInviteRole("MEMBER");
              setGeneratedLink(null);
              setGeneratedToken(null);
              setInviteOpen(true);
            }}
          >
            <UserPlus className="mr-1.5 size-4" />
            Invite Member
          </Button>
        )}
      </div>

      <Card className="border-border/80">
        <CardHeader>
          <CardTitle className="text-base">
            Team Members ({members.length})
          </CardTitle>
          <CardDescription>
            Owners manage all roles; Admins can manage boards and general
            members.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-border/60">
          {members.map((member) => {
            const isSelf = member.userId === currentUserId;
            const canEditRole = canChangeMemberRole(
              currentUserRole,
              member.role,
              member.role === "ADMIN" ? "MEMBER" : "ADMIN"
            );
            const canRemove = canRemoveMember(
              currentUserRole,
              member.role,
              isSelf
            );

            return (
              <div
                key={member.id}
                className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <UserAvatar
                    name={member.user.name}
                    image={member.user.image}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium">
                        {member.user.name}
                      </p>
                      {isSelf && (
                        <Badge variant="outline" className="text-[10px]">
                          You
                        </Badge>
                      )}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {member.user.email}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {canEditRole ? (
                    <Select
                      value={member.role}
                      onValueChange={(value) => {
                        if (value === "ADMIN" || value === "MEMBER") {
                          changeRoleMutation.mutate({
                            memberId: member.id,
                            role: value,
                          });
                        }
                      }}
                    >
                      <SelectTrigger size="sm" className="w-28">
                        <SelectValue>
                          <span>{member.role}</span>
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ADMIN">ADMIN</SelectItem>
                        <SelectItem value="MEMBER">MEMBER</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Badge variant="secondary">{member.role}</Badge>
                  )}

                  {canRemove && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-muted-foreground hover:text-destructive"
                      aria-label={`Remove ${member.user.name}`}
                      onClick={() => setRemovingMember(member)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {canInvite && (
        <Card className="border-border/80">
          <CardHeader>
            <CardTitle className="text-base">
              Pending Invitations ({invitations.length})
            </CardTitle>
            <CardDescription>
              Share an invite link or revoke unused invitations anytime.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {invitations.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No active invitations. Click &quot;Invite Member&quot; to create
                one.
              </p>
            ) : (
              <div className="divide-y divide-border/60">
                {invitations.map((inv) => {
                  const link =
                    typeof window !== "undefined"
                      ? `${window.location.origin}/invite/${inv.token}`
                      : `/invite/${inv.token}`;
                  return (
                    <div
                      key={inv.id}
                      className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">
                            {inv.email ? inv.email : "Reusable Invite Link"}
                          </span>
                          <Badge variant="secondary">{inv.role}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Created by {inv.invitedBy.name} · Expires{" "}
                          {new Date(inv.expiresAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => copyUrl(link, inv.id)}
                        >
                          {copiedId === inv.id ? (
                            <Check className="mr-1.5 size-3.5" />
                          ) : (
                            <Copy className="mr-1.5 size-3.5" />
                          )}
                          Copy Link
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          disabled={revokeInviteMutation.isPending}
                          onClick={() => revokeInviteMutation.mutate(inv.id)}
                        >
                          Revoke
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Invite Dialog */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Invite to Workspace</DialogTitle>
            <DialogDescription>
              Create a shareable invite link or target a specific teammate by
              email.
            </DialogDescription>
          </DialogHeader>

          <Tabs
            value={inviteTab}
            onValueChange={(v) => {
              if (v === "link" || v === "email") {
                setInviteTab(v);
                setGeneratedLink(null);
                setGeneratedToken(null);
              }
            }}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="link">
                <Link2 className="mr-1.5 size-3.5" />
                Invite Link
              </TabsTrigger>
              <TabsTrigger value="email">
                <Mail className="mr-1.5 size-3.5" />
                By Email
              </TabsTrigger>
            </TabsList>

            <div className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label>Role</Label>
                <Select
                  value={inviteRole}
                  onValueChange={(v) => {
                    if (v === "ADMIN" || v === "MEMBER") setInviteRole(v);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      <span>{inviteRole}</span>
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MEMBER">MEMBER</SelectItem>
                    {canInviteAdmin && (
                      <SelectItem value="ADMIN">ADMIN</SelectItem>
                    )}
                  </SelectContent>
                </Select>
                {!canInviteAdmin && (
                  <p className="text-xs text-muted-foreground">
                    Admins can only invite collaborators with the MEMBER role.
                  </p>
                )}
              </div>

              <TabsContent value="link" className="mt-0 space-y-3">
                <p className="text-xs text-muted-foreground">
                  Anyone with this link can join as {inviteRole} for the next 7
                  days.
                </p>
              </TabsContent>

              <TabsContent value="email" className="mt-0 space-y-1.5">
                <Label htmlFor="invite-email">Teammate Email</Label>
                <Input
                  id="invite-email"
                  type="email"
                  placeholder="teammate@company.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  They will see this invite automatically under{" "}
                  <span className="font-medium text-foreground">
                    Invitations
                  </span>{" "}
                  when they sign in, or you can share the invite link/code
                  below.
                </p>
              </TabsContent>

              {generatedLink && (
                <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-2.5">
                  <div className="space-y-1">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      Invite Link
                    </p>
                    <div className="flex items-center gap-2">
                      <Input
                        readOnly
                        value={generatedLink}
                        className="h-7 border-0 bg-background/80 text-xs font-mono focus-visible:ring-0"
                      />
                      <Button
                        type="button"
                        size="xs"
                        variant="secondary"
                        onClick={() => copyUrl(generatedLink, "modal-link")}
                      >
                        {copiedId === "modal-link" ? (
                          <Check className="size-3.5" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                      </Button>
                    </div>
                  </div>
                  {generatedToken && (
                    <div className="space-y-1">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        Invite Code
                      </p>
                      <div className="flex items-center gap-2">
                        <Input
                          readOnly
                          value={generatedToken}
                          className="h-7 border-0 bg-background/80 text-xs font-mono focus-visible:ring-0"
                        />
                        <Button
                          type="button"
                          size="xs"
                          variant="secondary"
                          onClick={() => copyUrl(generatedToken, "modal-code")}
                        >
                          {copiedId === "modal-code" ? (
                            <Check className="size-3.5" />
                          ) : (
                            <Copy className="size-3.5" />
                          )}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </Tabs>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setInviteOpen(false)}
            >
              Close
            </Button>
            <Button
              disabled={createInviteMutation.isPending}
              onClick={() => {
                if (inviteTab === "email") {
                  if (!inviteEmail.trim()) {
                    toast.error("Please enter an email address");
                    return;
                  }
                  createInviteMutation.mutate({
                    role: inviteRole,
                    email: inviteEmail.trim(),
                  });
                } else {
                  createInviteMutation.mutate({ role: inviteRole });
                }
              }}
            >
              {createInviteMutation.isPending ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : null}
              {inviteTab === "email" ? "Send Invite" : "Generate Link"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Member AlertDialog */}
      <AlertDialog
        open={Boolean(removingMember)}
        onOpenChange={(open) => !open && setRemovingMember(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove team member?</AlertDialogTitle>
            <AlertDialogDescription>
              {removingMember?.user.name} will lose access to all boards and
              tasks in this workspace.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                removingMember && removeMemberMutation.mutate(removingMember.id)
              }
            >
              Remove Member
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
