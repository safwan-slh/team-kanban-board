"use client";

import { Badge } from "@/components/ui/badge";
import { getLabelColor } from "@/lib/board-colors";
import { cn } from "@/lib/utils";
import type { BoardLabelItem } from "@/types/kanban";

interface LabelBadgeProps {
  label: Pick<BoardLabelItem, "name" | "color">;
  className?: string;
}

export function LabelBadge({ label, className }: LabelBadgeProps) {
  const cfg = getLabelColor(label.color);
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-5 max-w-[140px] gap-1 px-1.5 text-[10px] font-medium",
        cfg.badgeClass,
        className
      )}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full", cfg.dotClass)} />
      <span className="truncate">{label.name}</span>
    </Badge>
  );
}
