import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/activity";
import {
  ApiError,
  handleApiError,
  requireWorkspaceMember,
} from "@/lib/auth-guard";
import { resolveDoneColumnIds } from "@/lib/board-analytics";
import { getBoardTemplate } from "@/lib/board-templates";
import { prisma } from "@/lib/prisma";
import { canManageBoards } from "@/lib/rbac";
import { createBoardSchema } from "@/lib/validations/board";

type Params = { params: Promise<{ workspaceId: string }> };

const DEFAULT_COLUMNS = ["To Do", "In Progress", "Review", "Done"];

export async function GET(_request: Request, { params }: Params) {
  try {
    const { workspaceId } = await params;
    const { role } = await requireWorkspaceMember(workspaceId);

    const boards = await prisma.board.findMany({
      where: { workspaceId },
      orderBy: { updatedAt: "desc" },
      include: {
        columns: {
          select: {
            id: true,
            title: true,
            position: true,
            _count: {
              select: { tasks: true },
            },
          },
          orderBy: { position: "asc" },
        },
      },
    });

    return NextResponse.json({
      currentUserRole: role,
      boards: boards.map((b) => {
        const doneColumnIds = resolveDoneColumnIds(b.columns);
        const taskCount = b.columns.reduce(
          (sum, col) => sum + col._count.tasks,
          0
        );
        const completedTaskCount = b.columns.reduce(
          (sum, col) =>
            doneColumnIds.has(col.id) ? sum + col._count.tasks : sum,
          0
        );

        return {
          id: b.id,
          workspaceId: b.workspaceId,
          title: b.title,
          description: b.description,
          createdAt: b.createdAt,
          updatedAt: b.updatedAt,
          columnCount: b.columns.length,
          taskCount,
          completedTaskCount,
        };
      }),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { workspaceId } = await params;
    const { session, role } = await requireWorkspaceMember(workspaceId);

    if (!canManageBoards(role)) {
      throw new ApiError(
        403,
        "Only workspace owners and admins can create boards"
      );
    }

    const body = await request.json();
    const parsed = createBoardSchema.parse(body);
    const template = getBoardTemplate(parsed.template);

    const columnsToCreate = template
      ? template.columns.map((col, position) => ({
          title: col.title,
          position,
          color: col.color,
          wipLimit: col.wipLimit ?? null,
        }))
      : DEFAULT_COLUMNS.map((title, position) => ({
          title,
          position,
        }));

    const labelsToCreate = template
      ? template.labels.map((label) => ({
          name: label.name,
          color: label.color,
        }))
      : [];

    const board = await prisma.$transaction(async (tx) => {
      const created = await tx.board.create({
        data: {
          workspaceId,
          title: parsed.title,
          description:
            parsed.description && parsed.description.length > 0
              ? parsed.description
              : null,
          columns: {
            create: columnsToCreate,
          },
          ...(labelsToCreate.length > 0
            ? {
                labels: {
                  create: labelsToCreate,
                },
              }
            : {}),
        },
      });

      await recordActivity(tx, {
        boardId: created.id,
        actorId: session.user.id,
        action: "BOARD_CREATED",
        metadata: {
          boardTitle: created.title,
          ...(template ? { template: template.id } : {}),
        },
      });

      return created;
    });

    return NextResponse.json({ board }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
