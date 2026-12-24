"use client";

import { useQuery } from "@tanstack/react-query";
import { Activity, Loader2 } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { UserAvatar } from "@/components/user-avatar";
import { formatActivityMessage, formatRelativeTime } from "@/lib/format";
import type { ActivityLogItem } from "@/types/kanban";

interface BoardActivitySheetProps {
  boardId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectTask?: (taskId: string) => void;
}

export function BoardActivitySheet({
  boardId,
  open,
  onOpenChange,
  onSelectTask,
}: BoardActivitySheetProps) {
  const activityQuery = useQuery<{ activities: ActivityLogItem[] }>({
    queryKey: ["board-activity", boardId],
    queryFn: async () => {
      const res = await fetch(`/api/boards/${boardId}/activity`);
      if (!res.ok) throw new Error("Failed to load board activity");
      return res.json();
    },
    enabled: open,
    refetchInterval: open ? 5000 : false,
  });

  const activities = activityQuery.data?.activities ?? [];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-md">
        <SheetHeader className="shrink-0 border-b border-border px-5 py-4">
          <SheetTitle className="flex items-center gap-2 text-base">
            <Activity className="size-4" />
            Board Activity
          </SheetTitle>
          <SheetDescription>
            Recent changes across columns, tasks, and comments.
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="min-h-0 flex-1 px-5 py-4">
          {activityQuery.isLoading ? (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
              <Loader2 className="mr-2 size-4 animate-spin" />
              Loading activity...
            </div>
          ) : activities.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No activity recorded on this board yet.
            </p>
          ) : (
            <div className="space-y-4">
              {activities.map((item) => (
                <div key={item.id} className="flex items-start gap-3">
                  <UserAvatar
                    name={item.actor.name}
                    image={item.actor.image}
                    size="sm"
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs leading-relaxed">
                      <span className="font-medium text-foreground">
                        {item.actor.name}
                      </span>{" "}
                      <span className="text-muted-foreground">
                        {formatActivityMessage(
                          item.action,
                          item.metadata,
                          item.task?.title
                        )}
                      </span>
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span>{formatRelativeTime(item.createdAt)}</span>
                      {item.task && onSelectTask && (
                        <button
                          type="button"
                          onClick={() => {
                            onOpenChange(false);
                            onSelectTask(item.task!.id);
                          }}
                          className="font-medium text-foreground hover:underline"
                        >
                          View task
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
