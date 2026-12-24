"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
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
import { BOARD_COLOR_LIST, type BoardColorKey } from "@/lib/board-colors";
import { cn } from "@/lib/utils";
import type { ColumnWithTasks } from "@/types/kanban";

interface ColumnSettingsDialogProps {
  column: ColumnWithTasks | null;
  boardId: string;
  onClose: () => void;
}

export function ColumnSettingsDialog({
  column,
  boardId,
  onClose,
}: ColumnSettingsDialogProps) {
  const queryClient = useQueryClient();
  const open = Boolean(column);

  const [title, setTitle] = useState("");
  const [color, setColor] = useState<BoardColorKey | null>(null);
  const [wipLimitInput, setWipLimitInput] = useState("");

  useEffect(() => {
    if (column) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTitle(column.title);
      setColor((column.color as BoardColorKey | null) ?? null);
      setWipLimitInput(column.wipLimit !== null ? String(column.wipLimit) : "");
    }
  }, [column]);

  const updateMutation = useMutation({
    mutationFn: async (payload: {
      title: string;
      color: BoardColorKey | null;
      wipLimit: number | null;
    }) => {
      if (!column) return;
      const res = await fetch(`/api/columns/${column.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update column");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({ queryKey: ["board-activity", boardId] });
      toast.success("Column settings saved");
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast.error("Column title is required");
      return;
    }

    let parsedWip: number | null = null;
    const trimmedWip = wipLimitInput.trim();
    if (trimmedWip.length > 0) {
      const n = Number(trimmedWip);
      if (!Number.isInteger(n) || n < 1 || n > 999) {
        toast.error("WIP limit must be a whole number between 1 and 999");
        return;
      }
      parsedWip = n;
    }

    updateMutation.mutate({
      title: trimmedTitle,
      color,
      wipLimit: parsedWip,
    });
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Column Settings</DialogTitle>
          <DialogDescription>
            Customize the column title, header accent color, and WIP limit.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="col-settings-title">Title</Label>
            <Input
              id="col-settings-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={50}
              disabled={updateMutation.isPending}
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label>Header Color</Label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setColor(null)}
                className={cn(
                  "flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs transition-colors",
                  color === null
                    ? "border-foreground bg-muted font-medium"
                    : "border-border text-muted-foreground hover:bg-muted/50"
                )}
              >
                None
              </button>
              {BOARD_COLOR_LIST.map((item) => {
                const selected = color === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setColor(item.key)}
                    title={item.label}
                    aria-label={`Select ${item.label} color`}
                    aria-pressed={selected}
                    className={cn(
                      "flex size-7 items-center justify-center rounded-full transition-transform hover:scale-105",
                      item.dotClass,
                      selected && "ring-2 ring-foreground ring-offset-2 ring-offset-background"
                    )}
                  >
                    {selected && <Check className="size-3.5 text-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="col-settings-wip">WIP Limit (Optional)</Label>
            <Input
              id="col-settings-wip"
              type="number"
              min={1}
              max={999}
              placeholder="No limit"
              value={wipLimitInput}
              onChange={(e) => setWipLimitInput(e.target.value)}
              disabled={updateMutation.isPending}
            />
            <p className="text-[11px] text-muted-foreground">
              Highlights the column when the number of tasks exceeds this limit.
              Leave empty for unlimited.
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={updateMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={updateMutation.isPending || !title.trim()}
            >
              {updateMutation.isPending ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : null}
              Save Settings
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
