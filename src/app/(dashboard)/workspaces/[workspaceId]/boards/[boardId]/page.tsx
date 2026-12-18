import { KanbanBoardClient } from "@/components/kanban/kanban-board-client";

export default async function BoardPage({
  params,
}: {
  params: Promise<{ workspaceId: string; boardId: string }>;
}) {
  const { workspaceId, boardId } = await params;
  return <KanbanBoardClient workspaceId={workspaceId} boardId={boardId} />;
}
