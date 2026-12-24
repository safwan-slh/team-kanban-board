import type { BoardColorKey } from "@/lib/board-colors";

export const BOARD_TEMPLATE_KEYS = [
  "blank",
  "software-sprint",
  "bug-triage",
  "content-calendar",
] as const;

export type BoardTemplateKey = (typeof BOARD_TEMPLATE_KEYS)[number];

export interface BoardTemplateColumn {
  title: string;
  color: BoardColorKey;
  wipLimit?: number | null;
}

export interface BoardTemplateLabel {
  name: string;
  color: BoardColorKey;
}

export interface BoardTemplate {
  id: BoardTemplateKey;
  name: string;
  description: string;
  columns: BoardTemplateColumn[];
  labels: BoardTemplateLabel[];
}

export const BOARD_TEMPLATES: Record<BoardTemplateKey, BoardTemplate> = {
  blank: {
    id: "blank",
    name: "Blank",
    description: "Minimal 3-column Kanban workflow for any project.",
    columns: [
      { title: "To Do", color: "slate" },
      { title: "In Progress", color: "blue" },
      { title: "Done", color: "emerald" },
    ],
    labels: [],
  },
  "software-sprint": {
    id: "software-sprint",
    name: "Software Sprint",
    description: "Plan backlog, track active engineering work, and ship reviews.",
    columns: [
      { title: "Backlog", color: "slate" },
      { title: "To Do", color: "blue" },
      { title: "In Progress", color: "amber", wipLimit: 5 },
      { title: "Review", color: "violet", wipLimit: 3 },
      { title: "Done", color: "emerald" },
    ],
    labels: [
      { name: "Feature", color: "blue" },
      { name: "Bug", color: "rose" },
      { name: "Tech Debt", color: "amber" },
      { name: "Docs", color: "slate" },
    ],
  },
  "bug-triage": {
    id: "bug-triage",
    name: "Bug Triage",
    description: "Capture incoming issues, prioritize severity, and verify fixes.",
    columns: [
      { title: "Reported", color: "rose" },
      { title: "Triaged", color: "orange" },
      { title: "Fixing", color: "amber", wipLimit: 4 },
      { title: "QA Verify", color: "cyan" },
      { title: "Resolved", color: "emerald" },
    ],
    labels: [
      { name: "Critical", color: "rose" },
      { name: "Regression", color: "orange" },
      { name: "UI", color: "violet" },
      { name: "Backend", color: "blue" },
    ],
  },
  "content-calendar": {
    id: "content-calendar",
    name: "Content Calendar",
    description: "Move content ideas from drafting and editing to publication.",
    columns: [
      { title: "Ideas", color: "violet" },
      { title: "Drafting", color: "blue" },
      { title: "Editing", color: "amber" },
      { title: "Scheduled", color: "cyan" },
      { title: "Published", color: "emerald" },
    ],
    labels: [
      { name: "Blog", color: "blue" },
      { name: "Social", color: "cyan" },
      { name: "Video", color: "rose" },
      { name: "Newsletter", color: "emerald" },
    ],
  },
};

export const BOARD_TEMPLATE_LIST: BoardTemplate[] = BOARD_TEMPLATE_KEYS.map(
  (key) => BOARD_TEMPLATES[key]
);

export function getBoardTemplate(
  key: string | null | undefined
): BoardTemplate | null {
  if (!key) return null;
  if (key in BOARD_TEMPLATES) {
    return BOARD_TEMPLATES[key as BoardTemplateKey];
  }
  return null;
}
