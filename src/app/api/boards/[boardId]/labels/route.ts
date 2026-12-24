import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireBoardAccess,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canManageLabels } from "@/lib/rbac";
import { createLabelSchema } from "@/lib/validations/board";

type Params = { params: Promise<{ boardId: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { boardId } = await params;
    await requireBoardAccess(boardId);

    const labels = await prisma.label.findMany({
      where: { boardId },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ labels });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { boardId } = await params;
    const { role } = await requireBoardAccess(boardId);

    if (!canManageLabels(role)) {
      throw new ApiError(
        403,
        "Only workspace owners and admins can manage labels"
      );
    }

    const body = await request.json();
    const parsed = createLabelSchema.parse(body);

    const existing = await prisma.label.findFirst({
      where: {
        boardId,
        name: { equals: parsed.name, mode: "insensitive" },
      },
      select: { id: true },
    });

    if (existing) {
      throw new ApiError(
        409,
        "A label with this name already exists on this board"
      );
    }

    const label = await prisma.label.create({
      data: {
        boardId,
        name: parsed.name,
        color: parsed.color,
      },
    });

    return NextResponse.json({ label }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
