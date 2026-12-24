import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/activity";
import {
  ApiError,
  handleApiError,
  requireBoardAccess,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canManageBoards } from "@/lib/rbac";
import { updateBoardSchema } from "@/lib/validations/board";

type Params = { params: Promise<{ boardId: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { boardId } = await params;
    const { session, board, role } = await requireBoardAccess(boardId);

    const [columns, members, labels] = await Promise.all([
      prisma.column.findMany({
        where: { boardId },
        orderBy: { position: "asc" },
        include: {
          tasks: {
            orderBy: { position: "asc" },
            include: {
              assignee: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  image: true,
                },
              },
              creator: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  image: true,
                },
              },
              labels: {
                orderBy: { assignedAt: "asc" },
                include: {
                  label: {
                    select: {
                      id: true,
                      boardId: true,
                      name: true,
                      color: true,
                    },
                  },
                },
              },
              subtasks: {
                select: {
                  completed: true,
                },
              },
              _count: {
                select: {
                  comments: true,
                },
              },
            },
          },
        },
      }),
      prisma.workspaceMember.findMany({
        where: { workspaceId: board.workspaceId },
        orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
        },
      }),
      prisma.label.findMany({
        where: { boardId },
        orderBy: { name: "asc" },
        select: {
          id: true,
          boardId: true,
          name: true,
          color: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    return NextResponse.json({
      board,
      currentUserId: session.user.id,
      currentUserRole: role,
      members: members.map((m) => ({
        id: m.id,
        userId: m.userId,
        role: m.role,
        user: m.user,
      })),
      labels,
      columns: columns.map((col) => ({
        ...col,
        tasks: col.tasks.map(({ subtasks, labels: taskLabels, ...task }) => ({
          ...task,
          labels: taskLabels.map((tl) => tl.label),
          subtaskSummary: {
            total: subtasks.length,
            completed: subtasks.filter((s) => s.completed).length,
          },
        })),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { boardId } = await params;
    const { session, role } = await requireBoardAccess(boardId);

    if (!canManageBoards(role)) {
      throw new ApiError(
        403,
        "Only workspace owners and admins can edit boards"
      );
    }

    const body = await request.json();
    const parsed = updateBoardSchema.parse(body);

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.board.update({
        where: { id: boardId },
        data: {
          title: parsed.title,
          description:
            parsed.description !== undefined
              ? parsed.description && parsed.description.length > 0
                ? parsed.description
                : null
              : undefined,
        },
      });

      await recordActivity(tx, {
        boardId,
        actorId: session.user.id,
        action: "BOARD_UPDATED",
        metadata: { boardTitle: result.title },
      });

      return result;
    });

    return NextResponse.json({ board: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { boardId } = await params;
    const { role } = await requireBoardAccess(boardId);

    if (!canManageBoards(role)) {
      throw new ApiError(
        403,
        "Only workspace owners and admins can delete boards"
      );
    }

    await prisma.board.delete({
      where: { id: boardId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
