"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  Link2,
  Loader2,
  Mail,
  Shield,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { extractInviteToken } from "@/lib/invite-token";
import type { PendingUserInvitation } from "@/types/kanban";

interface InvitePreviewData {
  id: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  email: string | null;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  expiresAt: string;
  workspace: {
    id: string;
    name: string;
  };
  invitedBy: {
    name: string;
  };
  isAlreadyMember: boolean;
  emailMismatch?: boolean;
  currentUserEmail?: string | null;
}

interface JoinWorkspaceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pendingInvitations: PendingUserInvitation[];
  defaultTab?: "link" | "email";
}

export function JoinWorkspaceDialog({
  open,
  onOpenChange,
  pendingInvitations,
  defaultTab = "link",
}: JoinWorkspaceDialogProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [tabOverride, setTabOverride] = useState<"link" | "email" | null>(null);
  const [inviteInput, setInviteInput] = useState("");
  const [checkedToken, setCheckedToken] = useState<string | null>(null);
  const [preview, setPreview] = useState<InvitePreviewData | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const activeTab = tabOverride ?? defaultTab;

  function handleClose(nextOpen: boolean) {
    if (!nextOpen) {
      setTabOverride(null);
      setInviteInput("");
      setCheckedToken(null);
      setPreview(null);
      setPreviewError(null);
    }
    onOpenChange(nextOpen);
  }

  async function handleCheckInvite(e: React.FormEvent) {
    e.preventDefault();
    const token = extractInviteToken(inviteInput);
    if (!token) {
      setPreview(null);
      setCheckedToken(null);
      setPreviewError(
        "Please paste a valid invite link (e.g. .../invite/abc123) or invite code."
      );
      return;
    }

    setChecking(true);
    setPreviewError(null);
    try {
      const res = await fetch(`/api/invitations/${encodeURIComponent(token)}`);
      const json = await res.json();
      if (!res.ok) {
        setPreview(null);
        setCheckedToken(null);
        setPreviewError(json.error || "Invitation not found");
        return;
      }
      setCheckedToken(token);
      setPreview(json.invitation as InvitePreviewData);
    } catch {
      setPreview(null);
      setCheckedToken(null);
      setPreviewError("Unable to verify invitation. Please try again.");
    } finally {
      setChecking(false);
    }
  }

  const acceptMutation = useMutation({
    mutationFn: async (token: string) => {
      const res = await fetch(`/api/invitations/${encodeURIComponent(token)}`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to join workspace");
      }
      return json as { workspaceId: string };
    },
    onSuccess: ({ workspaceId }) => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      toast.success("Joined workspace!");
      handleClose(false);
      router.push(`/workspaces/${workspaceId}`);
      router.refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const declineMutation = useMutation({
    mutationFn: async (token: string) => {
      const res = await fetch(`/api/invitations/${encodeURIComponent(token)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to decline invitation");
      }
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      toast.success("Invitation declined");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const canAcceptPreview =
    Boolean(preview && checkedToken) &&
    preview?.status === "PENDING" &&
    !preview?.isAlreadyMember &&
    !preview?.emailMismatch;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-[440px] sm:max-w-[440px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Join Workspace</DialogTitle>
          <DialogDescription>
            Paste an invite link or code, or accept a workspace invitation sent
            to your email.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          className="min-w-0"
          onValueChange={(v) => {
            if (v === "link" || v === "email") {
              setTabOverride(v);
            }
          }}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="link">
              <Link2 className="mr-1.5 size-3.5" />
              Invite Link / Code
            </TabsTrigger>
            <TabsTrigger value="email">
              <Mail className="mr-1.5 size-3.5" />
              Email Invitations
              {pendingInvitations.length > 0 && (
                <Badge
                  variant="secondary"
                  className="ml-1.5 h-4 px-1.5 text-[10px]"
                >
                  {pendingInvitations.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="link" className="mt-4 space-y-4">
            <form onSubmit={handleCheckInvite} className="space-y-2">
              <Label htmlFor="join-invite-input">Invite Link or Code</Label>
              <div className="flex gap-2">
                <Input
                  id="join-invite-input"
                  placeholder="https://.../invite/abc123 or invite code"
                  value={inviteInput}
                  onChange={(e) => {
                    setInviteInput(e.target.value);
                    if (preview || previewError) {
                      setPreview(null);
                      setPreviewError(null);
                      setCheckedToken(null);
                    }
                  }}
                  autoFocus
                />
                <Button
                  type="submit"
                  variant="secondary"
                  disabled={checking || !inviteInput.trim()}
                >
                  {checking ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    "Check"
                  )}
                </Button>
              </div>
            </form>

            {previewError && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{previewError}</span>
              </div>
            )}

            {preview && checkedToken && (
              <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {preview.workspace.name}
                    </p>
                    <p className="break-words text-xs text-muted-foreground">
                      Invited by {preview.invitedBy.name}
                      {preview.email ? ` for ${preview.email}` : ""}
                    </p>
                  </div>
                  <Badge variant="secondary" className="gap-1">
                    <Shield className="size-3" />
                    {preview.role}
                  </Badge>
                </div>

                {preview.status !== "PENDING" ? (
                  <p className="text-xs text-destructive">
                    This invitation is {preview.status.toLowerCase()} and cannot
                    be accepted.
                  </p>
                ) : preview.emailMismatch ? (
                  <p className="text-xs text-destructive">
                    This invitation is restricted to{" "}
                    <span className="font-medium">{preview.email}</span> (you
                    are signed in as{" "}
                    <span className="font-medium">
                      {preview.currentUserEmail}
                    </span>
                    ).
                  </p>
                ) : preview.isAlreadyMember ? (
                  <div className="flex items-center justify-between gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="size-4" />
                      You are already a member of this workspace.
                    </span>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        handleClose(false);
                        router.push(`/workspaces/${preview.workspace.id}`);
                      }}
                    >
                      Open
                    </Button>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Expires on{" "}
                    {new Date(preview.expiresAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                    .
                  </p>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="email" className="mt-4 space-y-3">
            {pendingInvitations.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border py-8 text-center">
                <Mail className="mx-auto mb-2 size-6 text-muted-foreground" />
                <p className="text-sm font-medium">No pending email invites</p>
                <p className="mt-1 px-4 text-xs text-muted-foreground">
                  When a workspace owner or admin invites your email address, it
                  will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {pendingInvitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium">
                          {inv.workspace.name}
                        </p>
                        <Badge variant="secondary">{inv.role}</Badge>
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        From {inv.invitedBy.name} ({inv.invitedBy.email})
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        size="xs"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive"
                        disabled={
                          declineMutation.isPending || acceptMutation.isPending
                        }
                        onClick={() => declineMutation.mutate(inv.token)}
                        title="Decline invitation"
                      >
                        <X className="size-3.5" />
                      </Button>
                      <Button
                        size="xs"
                        disabled={
                          acceptMutation.isPending || declineMutation.isPending
                        }
                        onClick={() => acceptMutation.mutate(inv.token)}
                      >
                        {acceptMutation.isPending ? (
                          <Loader2 className="mr-1 size-3 animate-spin" />
                        ) : null}
                        Join
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        <DialogFooter>
          {activeTab === "link" ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleClose(false)}
              >
                Cancel
              </Button>
              <Button
                disabled={!canAcceptPreview || acceptMutation.isPending}
                onClick={() =>
                  checkedToken && acceptMutation.mutate(checkedToken)
                }
              >
                {acceptMutation.isPending ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Accept &amp; Join Workspace
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose(false)}
            >
              Close
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
