"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { LabelBadge } from "@/components/kanban/label-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BOARD_COLOR_LIST, type BoardColorKey } from "@/lib/board-colors";
import { cn } from "@/lib/utils";
import type { BoardLabelItem } from "@/types/kanban";

interface ManageLabelsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  boardId: string;
  labels: BoardLabelItem[];
  canManage: boolean;
}

export function ManageLabelsDialog({
  open,
  onOpenChange,
  boardId,
  labels,
  canManage,
}: ManageLabelsDialogProps) {
  const queryClient = useQueryClient();

  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState<BoardColorKey>("blue");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState<BoardColorKey>("blue");

  const invalidateBoard = () => {
    queryClient.invalidateQueries({ queryKey: ["board", boardId] });
  };

  const createLabelMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/boards/${boardId}/labels`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          color: newColor,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create label");
      return json;
    },
    onSuccess: () => {
      setNewName("");
      invalidateBoard();
      toast.success("Label created");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateLabelMutation = useMutation({
    mutationFn: async (input: {
      labelId: string;
      name: string;
      color: BoardColorKey;
    }) => {
      const res = await fetch(`/api/labels/${input.labelId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: input.name,
          color: input.color,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update label");
      return json;
    },
    onSuccess: () => {
      setEditingId(null);
      invalidateBoard();
      toast.success("Label updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteLabelMutation = useMutation({
    mutationFn: async (labelId: string) => {
      const res = await fetch(`/api/labels/${labelId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete label");
      return json;
    },
    onSuccess: () => {
      invalidateBoard();
      toast.success("Label deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Board Labels</DialogTitle>
          <DialogDescription>
            {canManage
              ? "Create and manage color-coded labels to categorize tasks on this board."
              : "Labels available on this board. Owners and admins can create or edit labels."}
          </DialogDescription>
        </DialogHeader>

        {canManage && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newName.trim()) return;
              createLabelMutation.mutate();
            }}
            className="space-y-3 rounded-lg border border-border bg-muted/25 p-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="new-label-name" className="text-xs">
                New Label
              </Label>
              <div className="flex gap-2">
                <Input
                  id="new-label-name"
                  placeholder="e.g. Bug, Frontend, Urgent"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  maxLength={32}
                  disabled={createLabelMutation.isPending}
                  className="h-8 bg-background text-sm"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={createLabelMutation.isPending || !newName.trim()}
                >
                  {createLabelMutation.isPending ? (
                    <Loader2 className="mr-1 size-3.5 animate-spin" />
                  ) : (
                    <Plus className="mr-1 size-3.5" />
                  )}
                  Add
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {BOARD_COLOR_LIST.map((item) => {
                const selected = newColor === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setNewColor(item.key)}
                    title={item.label}
                    aria-label={`Choose ${item.label}`}
                    aria-pressed={selected}
                    className={cn(
                      "flex size-6 items-center justify-center rounded-full transition-transform hover:scale-105",
                      item.dotClass,
                      selected &&
                        "ring-2 ring-foreground ring-offset-2 ring-offset-background"
                    )}
                  >
                    {selected && <Check className="size-3 text-white" />}
                  </button>
                );
              })}
            </div>
          </form>
        )}

        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {labels.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No labels yet.{" "}
              {canManage ? "Create your first label above." : ""}
            </p>
          ) : (
            labels.map((label) => {
              const isEditing = editingId === label.id;
              return (
                <div
                  key={label.id}
                  className="rounded-lg border border-border/80 bg-card p-2.5"
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = editName.trim();
                        if (!trimmed) return;
                        updateLabelMutation.mutate({
                          labelId: label.id,
                          name: trimmed,
                          color: editColor,
                        });
                      }}
                      className="space-y-2"
                    >
                      <div className="flex items-center gap-1.5">
                        <Input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          maxLength={32}
                          className="h-7 text-xs"
                          autoFocus
                        />
                        <Button
                          type="submit"
                          size="xs"
                          disabled={
                            updateLabelMutation.isPending || !editName.trim()
                          }
                        >
                          Save
                        </Button>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          onClick={() => setEditingId(null)}
                        >
                          <X className="size-3.5" />
                        </Button>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {BOARD_COLOR_LIST.map((item) => {
                          const selected = editColor === item.key;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => setEditColor(item.key)}
                              title={item.label}
                              className={cn(
                                "flex size-5 items-center justify-center rounded-full",
                                item.dotClass,
                                selected &&
                                  "ring-2 ring-foreground ring-offset-1 ring-offset-background"
                              )}
                            >
                              {selected && (
                                <Check className="size-2.5 text-white" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <LabelBadge label={label} />
                      {canManage && (
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            aria-label={`Edit ${label.name}`}
                            onClick={() => {
                              setEditingId(label.id);
                              setEditName(label.name);
                              setEditColor(
                                (label.color as BoardColorKey) || "slate"
                              );
                            }}
                          >
                            <Pencil className="size-3" />
                          </Button>
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            className="text-muted-foreground hover:text-destructive"
                            aria-label={`Delete ${label.name}`}
                            disabled={deleteLabelMutation.isPending}
                            onClick={() => deleteLabelMutation.mutate(label.id)}
                          >
                            <Trash2 className="size-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
