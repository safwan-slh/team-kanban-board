"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AtSign,
  Bell,
  Check,
  CheckCheck,
  Inbox,
  Loader2,
  Mail,
  MessageSquare,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { UserAvatar } from "@/components/user-avatar";
import type { NotificationType } from "@/generated/prisma/enums";
import { formatRelativeTime } from "@/lib/format";
import { getNotificationHref } from "@/lib/notification-utils";
import { cn } from "@/lib/utils";
import type { NotificationItem, NotificationsPayload } from "@/types/kanban";

const NOTIFICATIONS_QUERY_KEY = ["notifications"] as const;

function NotificationTypeBadge({ type }: { type: NotificationType }) {
  switch (type) {
    case "COMMENT_MENTION":
      return (
        <span className="flex size-4 items-center justify-center rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400">
          <AtSign className="size-2.5" />
        </span>
      );
    case "TASK_ASSIGNED":
      return (
        <span className="flex size-4 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <UserPlus className="size-2.5" />
        </span>
      );
    case "WORKSPACE_INVITE":
      return (
        <span className="flex size-4 items-center justify-center rounded-full bg-violet-500/15 text-violet-600 dark:text-violet-400">
          <Mail className="size-2.5" />
        </span>
      );
    case "WORKSPACE_INVITE_ACCEPTED":
      return (
        <span className="flex size-4 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <UserCheck className="size-2.5" />
        </span>
      );
    case "WORKSPACE_INVITE_DECLINED":
      return (
        <span className="flex size-4 items-center justify-center rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
          <UserX className="size-2.5" />
        </span>
      );
    case "TASK_COMMENTED":
    default:
      return (
        <span className="flex size-4 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
          <MessageSquare className="size-2.5" />
        </span>
      );
  }
}

export function NotificationBell() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const initializedRef = useRef(false);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const notificationsQuery = useQuery<NotificationsPayload>({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: async () => {
      const res = await fetch("/api/notifications?limit=30");
      if (!res.ok) throw new Error("Failed to load notifications");
      return res.json();
    },
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  });

  const markOneMutation = useMutation({
    mutationFn: async (input: { id: string; read: boolean }) => {
      const res = await fetch(`/api/notifications/${input.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read: input.read }),
      });
      if (!res.ok) throw new Error("Failed to update notification");
      return res.json();
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
      const prev = queryClient.getQueryData<NotificationsPayload>(
        NOTIFICATIONS_QUERY_KEY
      );
      if (prev) {
        let delta = 0;
        const nextList = prev.notifications.map((n) => {
          if (n.id !== input.id) return n;
          const wasUnread = !n.readAt;
          if (wasUnread && input.read) delta = -1;
          if (!wasUnread && !input.read) delta = 1;
          return {
            ...n,
            readAt: input.read ? new Date().toISOString() : null,
          };
        });
        queryClient.setQueryData<NotificationsPayload>(
          NOTIFICATIONS_QUERY_KEY,
          {
            notifications: nextList,
            unreadCount: Math.max(0, prev.unreadCount + delta),
          }
        );
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(NOTIFICATIONS_QUERY_KEY, ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/notifications", { method: "PATCH" });
      if (!res.ok) throw new Error("Failed to mark all notifications as read");
      return res.json();
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
      const prev = queryClient.getQueryData<NotificationsPayload>(
        NOTIFICATIONS_QUERY_KEY
      );
      if (prev) {
        const now = new Date().toISOString();
        queryClient.setQueryData<NotificationsPayload>(
          NOTIFICATIONS_QUERY_KEY,
          {
            notifications: prev.notifications.map((n) => ({
              ...n,
              readAt: n.readAt ?? now,
            })),
            unreadCount: 0,
          }
        );
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(NOTIFICATIONS_QUERY_KEY, ctx.prev);
      }
      toast.error("Failed to mark all as read");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/notifications/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to dismiss notification");
      return res.json();
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
      const prev = queryClient.getQueryData<NotificationsPayload>(
        NOTIFICATIONS_QUERY_KEY
      );
      if (prev) {
        const target = prev.notifications.find((n) => n.id === id);
        queryClient.setQueryData<NotificationsPayload>(
          NOTIFICATIONS_QUERY_KEY,
          {
            notifications: prev.notifications.filter((n) => n.id !== id),
            unreadCount:
              target && !target.readAt
                ? Math.max(0, prev.unreadCount - 1)
                : prev.unreadCount,
          }
        );
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(NOTIFICATIONS_QUERY_KEY, ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
    },
  });

  const [respondingInviteId, setRespondingInviteId] = useState<string | null>(
    null
  );

  const respondInviteMutation = useMutation({
    mutationFn: async (input: {
      notificationId: string;
      token: string;
      workspaceId: string;
      workspaceName: string;
      action: "accept" | "decline";
    }) => {
      setRespondingInviteId(input.notificationId);
      const res = await fetch(
        `/api/invitations/${encodeURIComponent(input.token)}`,
        {
          method: input.action === "accept" ? "POST" : "DELETE",
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error ||
            (input.action === "accept"
              ? "Failed to accept invitation"
              : "Failed to decline invitation")
        );
      }
      return input;
    },
    onSuccess: (input) => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      if (input.action === "accept") {
        toast.success(`Joined "${input.workspaceName}"`);
        setOpen(false);
        router.push(`/workspaces/${input.workspaceId}`);
      } else {
        toast.success(`Declined invitation to "${input.workspaceName}"`);
      }
    },
    onError: (err: Error) => {
      toast.error(err.message);
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
    },
    onSettled: () => {
      setRespondingInviteId(null);
    },
  });

  // Real-time toast alert when a brand-new unread notification arrives during polling
  useEffect(() => {
    const list = notificationsQuery.data?.notifications;
    if (!list) return;

    if (!initializedRef.current) {
      for (const item of list) {
        seenIdsRef.current.add(item.id);
      }
      initializedRef.current = true;
      return;
    }

    const newlyArrived = list.filter(
      (item) => !item.readAt && !seenIdsRef.current.has(item.id)
    );

    for (const item of list) {
      seenIdsRef.current.add(item.id);
    }

    if (newlyArrived.length === 0) return;

    const latest = newlyArrived[0];
    const href = getNotificationHref({
      workspaceId: latest.workspaceId,
      boardId: latest.boardId,
      taskId: latest.taskId,
      type: latest.type,
      invitationToken: latest.invitation?.token,
      invitationStatus: latest.invitation?.status,
    });

    toast(`${latest.actor.name} ${latest.title}`, {
      description: latest.body ?? latest.board?.title ?? latest.workspace.name,
      action: {
        label: "View",
        onClick: () => {
          markOneMutation.mutate({ id: latest.id, read: true });
          router.push(href);
        },
      },
    });
  }, [notificationsQuery.data, router, markOneMutation]);

  const notifications = notificationsQuery.data?.notifications ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;

  const visibleNotifications =
    filter === "unread"
      ? notifications.filter((n) => !n.readAt)
      : notifications;

  function handleOpenNotification(item: NotificationItem) {
    if (!item.readAt) {
      markOneMutation.mutate({ id: item.id, read: true });
    }
    setOpen(false);
    router.push(
      getNotificationHref({
        workspaceId: item.workspaceId,
        boardId: item.boardId,
        taskId: item.taskId,
        type: item.type,
        invitationToken: item.invitation?.token,
        invitationStatus: item.invitation?.status,
      })
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="relative shrink-0"
                  aria-label={
                    unreadCount > 0
                      ? `Notifications (${unreadCount} unread)`
                      : "Notifications"
                  }
                />
              }
            />
          }
        >
          <Bell className="size-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground ring-2 ring-background">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </TooltipTrigger>
        <TooltipContent side="bottom">Notifications</TooltipContent>
      </Tooltip>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[360px] gap-0 overflow-hidden p-0 sm:w-[390px]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/70 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">Notifications</h3>
            {unreadCount > 0 && (
              <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary">
                {unreadCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => markAllReadMutation.mutate()}
                disabled={markAllReadMutation.isPending}
                className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
              >
                <CheckCheck className="mr-1 size-3" />
                Mark all read
              </Button>
            )}
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 border-b border-border/60 bg-muted/25 px-3 py-1.5">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              filter === "all"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setFilter("unread")}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              filter === "unread"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Unread{unreadCount > 0 ? ` (${unreadCount})` : ""}
          </button>
        </div>

        {/* List */}
        <div className="max-h-[380px] overflow-y-auto divide-y divide-border/50">
          {visibleNotifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
              <div className="mb-2.5 flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Inbox className="size-4" />
              </div>
              <p className="text-sm font-medium">
                {filter === "unread"
                  ? "No unread notifications"
                  : "All caught up"}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {filter === "unread"
                  ? "You have read all your recent updates."
                  : "Mentions, task assignments, and comments will appear here."}
              </p>
            </div>
          ) : (
            visibleNotifications.map((item) => {
              const isUnread = !item.readAt;
              const isInvite = item.type === "WORKSPACE_INVITE";
              const isPendingInvite =
                isInvite && item.invitation?.status === "PENDING";
              const isResponding = respondingInviteId === item.id;

              return (
                <div
                  key={item.id}
                  className={cn(
                    "group relative flex items-start gap-2.5 px-3.5 py-3 transition-colors hover:bg-muted/50",
                    isUnread && "bg-primary/[0.03]"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => handleOpenNotification(item)}
                      className="flex w-full min-w-0 items-start gap-2.5 text-left"
                    >
                      <div className="relative mt-0.5 shrink-0">
                        <UserAvatar
                          name={item.actor.name}
                          image={item.actor.image}
                          size="sm"
                        />
                        <span className="absolute -right-1 -bottom-1 rounded-full bg-background p-0.5">
                          <NotificationTypeBadge type={item.type} />
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-xs leading-snug text-foreground">
                          <span className="font-semibold">
                            {item.actor.name}
                          </span>{" "}
                          <span className="text-muted-foreground">
                            {item.title}
                          </span>
                        </p>

                        {item.body && (
                          <p className="mt-1 line-clamp-2 rounded bg-muted/60 px-2 py-1 text-[11px] text-muted-foreground">
                            {item.body}
                          </p>
                        )}

                        <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span className="truncate">
                            {item.board?.title ?? item.workspace.name}
                          </span>
                          <span>·</span>
                          <span className="shrink-0">
                            {formatRelativeTime(item.createdAt)}
                          </span>
                        </div>
                      </div>
                    </button>

                    {isPendingInvite && item.invitation && (
                      <div className="mt-2 flex items-center gap-1.5 pl-9">
                        <Button
                          type="button"
                          size="xs"
                          disabled={isResponding}
                          onClick={() =>
                            respondInviteMutation.mutate({
                              notificationId: item.id,
                              token: item.invitation!.token,
                              workspaceId: item.workspaceId,
                              workspaceName: item.workspace.name,
                              action: "accept",
                            })
                          }
                          className="h-6 px-2.5 text-[11px]"
                        >
                          {isResponding ? (
                            <Loader2 className="mr-1 size-3 animate-spin" />
                          ) : (
                            <Check className="mr-1 size-3" />
                          )}
                          Accept
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          disabled={isResponding}
                          onClick={() =>
                            respondInviteMutation.mutate({
                              notificationId: item.id,
                              token: item.invitation!.token,
                              workspaceId: item.workspaceId,
                              workspaceName: item.workspace.name,
                              action: "decline",
                            })
                          }
                          className="h-6 px-2.5 text-[11px]"
                        >
                          Decline
                        </Button>
                      </div>
                    )}

                    {isInvite &&
                      item.invitation &&
                      !isPendingInvite && (
                        <div className="mt-1.5 pl-9">
                          <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                            {item.invitation.status === "ACCEPTED"
                              ? "Accepted"
                              : item.invitation.status === "REVOKED"
                                ? "Declined / Revoked"
                                : "Expired"}
                          </span>
                        </div>
                      )}
                  </div>

                  {/* Unread dot & Hover Actions */}
                  <div className="flex shrink-0 flex-col items-end gap-1 pt-0.5">
                    {isUnread && (
                      <span
                        className="size-2 rounded-full bg-primary group-hover:hidden"
                        aria-hidden="true"
                      />
                    )}
                    <div className="hidden items-center gap-0.5 group-hover:flex group-focus-within:flex">
                      <button
                        type="button"
                        onClick={() =>
                          markOneMutation.mutate({
                            id: item.id,
                            read: isUnread,
                          })
                        }
                        title={isUnread ? "Mark as read" : "Mark as unread"}
                        aria-label={
                          isUnread ? "Mark as read" : "Mark as unread"
                        }
                        className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Check className="size-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(item.id)}
                        title="Dismiss"
                        aria-label="Dismiss notification"
                        className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
