import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/activity";
import {
  ApiError,
  handleApiError,
  requireColumnAccess,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canManageColumns } from "@/lib/rbac";
import { updateColumnSchema } from "@/lib/validations/board";

type Params = { params: Promise<{ columnId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { columnId } = await params;
    const { session, column, board, role } =
      await requireColumnAccess(columnId);

    if (!canManageColumns(role)) {
      throw new ApiError(
        403,
        "Only workspace owners and admins can edit columns"
      );
    }

    const body = await request.json();
    const parsed = updateColumnSchema.parse(body);

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.column.update({
        where: { id: columnId },
        data: {
          title: parsed.title,
          color: parsed.color,
          wipLimit: parsed.wipLimit,
        },
      });

      if (parsed.title !== undefined && column.title !== parsed.title) {
        await recordActivity(tx, {
          boardId: board.id,
          actorId: session.user.id,
          action: "COLUMN_RENAMED",
          metadata: {
            oldTitle: column.title,
            newTitle: parsed.title,
          },
        });
      }

      return result;
    });

    return NextResponse.json({ column: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { columnId } = await params;
    const { session, column, board, role } =
      await requireColumnAccess(columnId);

    if (!canManageColumns(role)) {
      throw new ApiError(
        403,
        "Only workspace owners and admins can delete columns"
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.column.delete({
        where: { id: columnId },
      });

      await recordActivity(tx, {
        boardId: board.id,
        actorId: session.user.id,
        action: "COLUMN_DELETED",
        metadata: { columnTitle: column.title },
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
