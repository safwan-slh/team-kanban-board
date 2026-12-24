"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bug,
  CalendarDays,
  Check,
  Columns3,
  LayoutGrid,
  Loader2,
  Rocket,
  Tag,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ComponentType } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { BOARD_COLORS } from "@/lib/board-colors";
import {
  BOARD_TEMPLATE_LIST,
  type BoardTemplateKey,
} from "@/lib/board-templates";
import { cn } from "@/lib/utils";

const TEMPLATE_ICONS: Record<
  BoardTemplateKey,
  ComponentType<{ className?: string }>
> = {
  blank: LayoutGrid,
  "software-sprint": Rocket,
  "bug-triage": Bug,
  "content-calendar": CalendarDays,
};

interface CreateBoardDialogProps {
  workspaceId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateBoardDialog({
  workspaceId,
  open,
  onOpenChange,
}: CreateBoardDialogProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [template, setTemplate] = useState<BoardTemplateKey>("software-sprint");

  const createMutation = useMutation({
    mutationFn: async (input: {
      title: string;
      description: string;
      template: BoardTemplateKey;
    }) => {
      const res = await fetch(`/api/workspaces/${workspaceId}/boards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create board");
      return json.board as { id: string; title: string };
    },
    onSuccess: (board) => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-boards", workspaceId],
      });
      queryClient.invalidateQueries({
        queryKey: ["workspace-overview", workspaceId],
      });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      onOpenChange(false);
      setTitle("");
      setDescription("");
      setTemplate("software-sprint");
      toast.success(`Board "${board.title}" created`);
      router.push(`/workspaces/${workspaceId}/boards/${board.id}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Create Board</DialogTitle>
          <DialogDescription>
            Choose a starter template with preconfigured columns and labels.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim().length < 2) {
              toast.error("Board title must be at least 2 characters");
              return;
            }
            createMutation.mutate({
              title: title.trim(),
              description: description.trim(),
              template,
            });
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="create-board-title">Title</Label>
            <Input
              id="create-board-title"
              placeholder="e.g. Q2 Engineering Roadmap"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label>Template</Label>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {BOARD_TEMPLATE_LIST.map((tpl) => {
                const Icon = TEMPLATE_ICONS[tpl.id];
                const selected = template === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplate(tpl.id)}
                    aria-pressed={selected}
                    className={cn(
                      "flex flex-col gap-2 rounded-lg border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected
                        ? "border-foreground bg-muted/60 shadow-xs"
                        : "border-border/80 hover:border-foreground/30 hover:bg-muted/30"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-md border",
                            selected
                              ? "border-foreground/20 bg-foreground text-background"
                              : "border-border bg-background text-muted-foreground"
                          )}
                        >
                          <Icon className="size-3.5" />
                        </div>
                        <span className="text-sm font-medium">{tpl.name}</span>
                      </div>
                      {selected && (
                        <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
                          <Check className="size-2.5" />
                        </span>
                      )}
                    </div>

                    <p className="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                      {tpl.description}
                    </p>

                    <div className="mt-auto flex flex-wrap items-center gap-1 pt-0.5">
                      {tpl.columns.map((col) => (
                        <span
                          key={col.title}
                          className="inline-flex items-center gap-1 rounded bg-background/80 px-1.5 py-0.5 text-[10px] text-muted-foreground ring-1 ring-border/70"
                        >
                          <span
                            className={cn(
                              "size-1.5 rounded-full",
                              BOARD_COLORS[col.color].dotClass
                            )}
                          />
                          {col.title}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Columns3 className="size-3" />
                        {tpl.columns.length} columns
                      </span>
                      {tpl.labels.length > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Tag className="size-3" />
                          {tpl.labels.length} labels
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="create-board-desc">Description (optional)</Label>
            <Textarea
              id="create-board-desc"
              placeholder="Goals or scope for this board..."
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : null}
              Create Board
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
