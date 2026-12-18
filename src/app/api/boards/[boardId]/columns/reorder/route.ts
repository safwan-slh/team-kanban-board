import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/activity";
import {
  ApiError,
  handleApiError,
  requireBoardAccess,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canManageColumns } from "@/lib/rbac";
import { reorderColumnsSchema } from "@/lib/validations/board";

type Params = { params: Promise<{ boardId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { boardId } = await params;
    const { session, role } = await requireBoardAccess(boardId);

    if (!canManageColumns(role)) {
      throw new ApiError(
        403,
        "Only workspace owners and admins can reorder columns"
      );
    }

    const body = await request.json();
    const parsed = reorderColumnsSchema.parse(body);

    const existingColumns = await prisma.column.findMany({
      where: { boardId },
      select: { id: true },
    });

    const existingIds = new Set(existingColumns.map((c) => c.id));
    const uniqueInputIds = new Set(parsed.columnIds);

    if (
      uniqueInputIds.size !== existingIds.size ||
      parsed.columnIds.some((id) => !existingIds.has(id))
    ) {
      throw new ApiError(
        400,
        "Column list must include all columns belonging to this board"
      );
    }

    await prisma.$transaction(async (tx) => {
      await Promise.all(
        parsed.columnIds.map((id, position) =>
          tx.column.update({
            where: { id },
            data: { position },
          })
        )
      );

      await recordActivity(tx, {
        boardId,
        actorId: session.user.id,
        action: "COLUMN_REORDERED",
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
