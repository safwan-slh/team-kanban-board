export const BOARD_COLOR_KEYS = [
  "slate",
  "blue",
  "emerald",
  "amber",
  "rose",
  "violet",
  "cyan",
  "orange",
] as const;

export type BoardColorKey = (typeof BOARD_COLOR_KEYS)[number];

export interface BoardColorConfig {
  key: BoardColorKey;
  label: string;
  dotClass: string;
  barClass: string;
  badgeClass: string;
}

export const BOARD_COLORS: Record<BoardColorKey, BoardColorConfig> = {
  slate: {
    key: "slate",
    label: "Slate",
    dotClass: "bg-slate-500",
    barClass: "bg-slate-500",
    badgeClass:
      "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300",
  },
  blue: {
    key: "blue",
    label: "Blue",
    dotClass: "bg-blue-500",
    barClass: "bg-blue-500",
    badgeClass:
      "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  },
  emerald: {
    key: "emerald",
    label: "Emerald",
    dotClass: "bg-emerald-500",
    barClass: "bg-emerald-500",
    badgeClass:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  amber: {
    key: "amber",
    label: "Amber",
    dotClass: "bg-amber-500",
    barClass: "bg-amber-500",
    badgeClass:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  rose: {
    key: "rose",
    label: "Rose",
    dotClass: "bg-rose-500",
    barClass: "bg-rose-500",
    badgeClass:
      "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  },
  violet: {
    key: "violet",
    label: "Violet",
    dotClass: "bg-violet-500",
    barClass: "bg-violet-500",
    badgeClass:
      "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  },
  cyan: {
    key: "cyan",
    label: "Cyan",
    dotClass: "bg-cyan-500",
    barClass: "bg-cyan-500",
    badgeClass:
      "border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
  },
  orange: {
    key: "orange",
    label: "Orange",
    dotClass: "bg-orange-500",
    barClass: "bg-orange-500",
    badgeClass:
      "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300",
  },
};

export const BOARD_COLOR_LIST: BoardColorConfig[] = BOARD_COLOR_KEYS.map(
  (key) => BOARD_COLORS[key]
);

export function getBoardColor(
  color: string | null | undefined
): BoardColorConfig | null {
  if (!color) return null;
  if (color in BOARD_COLORS) {
    return BOARD_COLORS[color as BoardColorKey];
  }
  return null;
}

export function getLabelColor(color: string | null | undefined): BoardColorConfig {
  return getBoardColor(color) ?? BOARD_COLORS.slate;
}
