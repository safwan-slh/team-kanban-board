"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  Columns3,
  Loader2,
  LogOut,
  Shield,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/theme-toggle";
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
import { signOut, useSession } from "@/lib/auth-client";

interface InvitePreview {
  invitation: {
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
  };
}

export default function InviteAcceptPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const { data: session, isPending: sessionLoading } = useSession();

  const token = params.token;

  const inviteQuery = useQuery<InvitePreview>({
    queryKey: ["invitation", token],
    queryFn: async () => {
      const res = await fetch(`/api/invitations/${token}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Invitation not found");
      }
      return data;
    },
  });

  const acceptMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/invitations/${token}`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not accept invitation");
      }
      return data as { workspaceId: string };
    },
    onSuccess: (data) => {
      toast.success("Joined workspace!");
      router.push(`/workspaces/${data.workspaceId}`);
      router.refresh();
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const declineMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/invitations/${token}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not decline invitation");
      }
      return data;
    },
    onSuccess: () => {
      toast.success("Invitation declined");
      router.push("/workspaces");
      router.refresh();
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  async function handleSwitchAccount() {
    await signOut();
    router.push(`/login?redirect=${encodeURIComponent(`/invite/${token}`)}`);
    router.refresh();
  }

  const inv = inviteQuery.data?.invitation;
  const isValid = inv?.status === "PENDING";
  const isEmailRecipient = Boolean(
    session &&
      inv?.email &&
      inv.email.toLowerCase() === session.user.email.toLowerCase()
  );

  return (
    <div className="min-h-screen flex flex-col bg-muted/20">
      <header className="flex h-14 items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 text-sm font-semibold tracking-tight"
        >
          <span className="flex size-7 items-center justify-center rounded-md bg-foreground text-background">
            <Columns3 className="size-4" />
          </span>
          <span>LinearBoard</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md border-border/80 shadow-sm">
          {inviteQuery.isLoading || sessionLoading ? (
            <CardContent className="flex flex-col items-center justify-center py-12 text-sm text-muted-foreground">
              <Loader2 className="mb-3 size-5 animate-spin" />
              Loading invitation details...
            </CardContent>
          ) : inviteQuery.isError || !inv ? (
            <>
              <CardHeader>
                <div className="mb-2 flex size-9 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                  <AlertCircle className="size-5" />
                </div>
                <CardTitle>Invitation Unavailable</CardTitle>
                <CardDescription>
                  {inviteQuery.error instanceof Error
                    ? inviteQuery.error.message
                    : "This invitation link is invalid or no longer exists."}
                </CardDescription>
              </CardHeader>
              <CardFooter>
                <Button
                  variant="outline"
                  className="w-full"
                  nativeButton={false}
                  render={<Link href="/workspaces" />}
                >
                  Go to Workspaces
                </Button>
              </CardFooter>
            </>
          ) : (
            <>
              <CardHeader>
                <div className="mb-2 flex items-center justify-between">
                  <Badge variant="secondary" className="gap-1 font-medium">
                    <Shield className="size-3" />
                    {inv.role}
                  </Badge>
                  {!isValid && (
                    <Badge variant="destructive">{inv.status}</Badge>
                  )}
                </div>
                <CardTitle className="text-xl">
                  Join {inv.workspace.name}
                </CardTitle>
                <CardDescription>
                  {inv.invitedBy.name} invited you to collaborate on{" "}
                  <span className="font-medium text-foreground">
                    {inv.workspace.name}
                  </span>
                  {inv.email ? ` (${inv.email})` : ""}.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-3 text-sm">
                {!isValid ? (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-destructive">
                    This invitation is {inv.status.toLowerCase()} and can no
                    longer be accepted.
                  </div>
                ) : inv.emailMismatch ? (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                    You are signed in as{" "}
                    <span className="font-medium">
                      {inv.currentUserEmail || session?.user.email}
                    </span>
                    , but this invitation was sent to{" "}
                    <span className="font-medium">{inv.email}</span>.
                  </div>
                ) : inv.isAlreadyMember ? (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="size-4 shrink-0" />
                    <span>You are already a member of this workspace.</span>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Expires on{" "}
                    {new Date(inv.expiresAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                    .
                  </p>
                )}
              </CardContent>

              <CardFooter className="flex flex-col gap-2">
                {!isValid ? (
                  <Button
                    variant="outline"
                    className="w-full"
                    nativeButton={false}
                    render={<Link href="/workspaces" />}
                  >
                    Back to Workspaces
                  </Button>
                ) : session && inv.emailMismatch ? (
                  <div className="grid w-full gap-2">
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={handleSwitchAccount}
                    >
                      <LogOut className="mr-2 size-4" />
                      Sign Out &amp; Switch Account
                    </Button>
                    {inv.isAlreadyMember && (
                      <Button
                        variant="ghost"
                        className="w-full"
                        nativeButton={false}
                        render={<Link href={`/workspaces/${inv.workspace.id}`} />}
                      >
                        Open Workspace Anyway
                      </Button>
                    )}
                  </div>
                ) : inv.isAlreadyMember ? (
                  <Button
                    className="w-full"
                    nativeButton={false}
                    render={<Link href={`/workspaces/${inv.workspace.id}`} />}
                  >
                    Open Workspace
                  </Button>
                ) : session ? (
                  <div className="grid w-full gap-2">
                    <Button
                      className="w-full"
                      disabled={
                        acceptMutation.isPending || declineMutation.isPending
                      }
                      onClick={() => acceptMutation.mutate()}
                    >
                      {acceptMutation.isPending ? (
                        <Loader2 className="mr-2 size-4 animate-spin" />
                      ) : null}
                      Accept &amp; Join Workspace
                    </Button>
                    {isEmailRecipient && (
                      <Button
                        variant="outline"
                        className="w-full text-destructive hover:text-destructive"
                        disabled={
                          declineMutation.isPending || acceptMutation.isPending
                        }
                        onClick={() => declineMutation.mutate()}
                      >
                        <X className="mr-2 size-4" />
                        Decline Invitation
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="grid w-full gap-2">
                    <Button
                      className="w-full"
                      nativeButton={false}
                      render={
                        <Link
                          href={`/login?redirect=${encodeURIComponent(`/invite/${token}`)}`}
                        />
                      }
                    >
                      Sign In to Accept
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full"
                      nativeButton={false}
                      render={
                        <Link
                          href={`/register?redirect=${encodeURIComponent(`/invite/${token}`)}`}
                        />
                      }
                    >
                      Create Account to Join
                    </Button>
                  </div>
                )}
              </CardFooter>
            </>
          )}
        </Card>
      </main>
    </div>
  );
}
