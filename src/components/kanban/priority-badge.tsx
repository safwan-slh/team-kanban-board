"use client";

import { ArrowDown, ArrowRight, ArrowUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { TaskPriority } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";

const PRIORITY_CONFIG: Record<
  TaskPriority,
  { label: string; className: string; icon: typeof ArrowUp }
> = {
  HIGH: {
    label: "High",
    className:
      "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400",
    icon: ArrowUp,
  },
  MEDIUM: {
    label: "Medium",
    className:
      "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
    icon: ArrowRight,
  },
  LOW: {
    label: "Low",
    className:
      "border-zinc-400/30 bg-zinc-500/10 text-zinc-600 dark:text-zinc-400",
    icon: ArrowDown,
  },
};

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const cfg = PRIORITY_CONFIG[priority];
  const Icon = cfg.icon;
  return (
    <Badge
      variant="outline"
      className={cn("h-5 gap-1 px-1.5 text-[10px] font-medium", cfg.className)}
    >
      <Icon className="size-2.5" />
      {cfg.label}
    </Badge>
  );
}
