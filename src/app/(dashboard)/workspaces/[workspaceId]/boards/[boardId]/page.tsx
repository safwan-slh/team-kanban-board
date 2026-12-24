import { KanbanBoardClient } from "@/components/kanban/kanban-board-client";

export default async function BoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceId: string; boardId: string }>;
  searchParams: Promise<{ task?: string | string[] }>;
}) {
  const [{ workspaceId, boardId }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const initialTaskId =
    typeof resolvedSearchParams.task === "string"
      ? resolvedSearchParams.task
      : null;

  return (
    <KanbanBoardClient
      workspaceId={workspaceId}
      boardId={boardId}
      initialTaskId={initialTaskId}
    />
  );
}
