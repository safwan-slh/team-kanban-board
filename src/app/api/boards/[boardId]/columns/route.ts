import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/activity";
import {
  ApiError,
  handleApiError,
  requireBoardAccess,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canManageColumns } from "@/lib/rbac";
import { createColumnSchema } from "@/lib/validations/board";

type Params = { params: Promise<{ boardId: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const { boardId } = await params;
    const { session, role } = await requireBoardAccess(boardId);

    if (!canManageColumns(role)) {
      throw new ApiError(
        403,
        "Only workspace owners and admins can add columns"
      );
    }

    const body = await request.json();
    const parsed = createColumnSchema.parse(body);

    const column = await prisma.$transaction(async (tx) => {
      const lastCol = await tx.column.findFirst({
        where: { boardId },
        orderBy: { position: "desc" },
        select: { position: true },
      });

      const nextPosition = lastCol ? lastCol.position + 1 : 0;

      const created = await tx.column.create({
        data: {
          boardId,
          title: parsed.title,
          position: nextPosition,
          color: parsed.color ?? null,
          wipLimit: parsed.wipLimit ?? null,
        },
      });

      await recordActivity(tx, {
        boardId,
        actorId: session.user.id,
        action: "COLUMN_CREATED",
        metadata: { columnTitle: created.title },
      });

      return created;
    });

    return NextResponse.json({ column }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
