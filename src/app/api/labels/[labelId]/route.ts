import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireLabelAccess,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canManageLabels } from "@/lib/rbac";
import { updateLabelSchema } from "@/lib/validations/board";

type Params = { params: Promise<{ labelId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { labelId } = await params;
    const { label, board, role } = await requireLabelAccess(labelId);

    if (!canManageLabels(role)) {
      throw new ApiError(
        403,
        "Only workspace owners and admins can manage labels"
      );
    }

    const body = await request.json();
    const parsed = updateLabelSchema.parse(body);

    if (
      parsed.name !== undefined &&
      parsed.name.toLowerCase() !== label.name.toLowerCase()
    ) {
      const duplicate = await prisma.label.findFirst({
        where: {
          boardId: board.id,
          id: { not: labelId },
          name: { equals: parsed.name, mode: "insensitive" },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new ApiError(
          409,
          "A label with this name already exists on this board"
        );
      }
    }

    const updated = await prisma.label.update({
      where: { id: labelId },
      data: {
        name: parsed.name,
        color: parsed.color,
      },
    });

    return NextResponse.json({ label: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { labelId } = await params;
    const { role } = await requireLabelAccess(labelId);

    if (!canManageLabels(role)) {
      throw new ApiError(
        403,
        "Only workspace owners and admins can manage labels"
      );
    }

    await prisma.label.delete({
      where: { id: labelId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
