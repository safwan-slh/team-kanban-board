"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Link2, Loader2, Mail } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { WorkspaceRole } from "@/generated/prisma/enums";
import { canInviteWithRole } from "@/lib/rbac";
import type { WorkspaceInvitationItem } from "@/types/kanban";

interface InviteMemberDialogProps {
  workspaceId: string;
  actorRole: WorkspaceRole;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function InviteMemberDialog({
  workspaceId,
  actorRole,
  open,
  onOpenChange,
}: InviteMemberDialogProps) {
  const queryClient = useQueryClient();
  const [inviteTab, setInviteTab] = useState<"link" | "email">("link");
  const [inviteRole, setInviteRole] = useState<"ADMIN" | "MEMBER">("MEMBER");
  const [inviteEmail, setInviteEmail] = useState("");
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const canInviteAdmin = canInviteWithRole(actorRole, "ADMIN");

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

  async function copyText(text: string, id: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.error("Failed to copy");
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    onOpenChange(nextOpen);
    if (!nextOpen) {
      setGeneratedLink(null);
      setGeneratedToken(null);
      setInviteEmail("");
      setInviteRole("MEMBER");
      setInviteTab("link");
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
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
              <Label htmlFor="ws-invite-email">Teammate Email</Label>
              <Input
                id="ws-invite-email"
                type="email"
                placeholder="teammate@company.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                They will receive an in-app notification and can accept
                immediately, or you can share the invite link/code below.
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
                      className="h-7 border-0 bg-background/80 font-mono text-xs focus-visible:ring-0"
                    />
                    <Button
                      type="button"
                      size="xs"
                      variant="secondary"
                      onClick={() => copyText(generatedLink, "modal-link")}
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
                        className="h-7 border-0 bg-background/80 font-mono text-xs focus-visible:ring-0"
                      />
                      <Button
                        type="button"
                        size="xs"
                        variant="secondary"
                        onClick={() => copyText(generatedToken, "modal-code")}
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
            onClick={() => handleOpenChange(false)}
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
  );
}
