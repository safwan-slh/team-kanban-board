import { NextResponse } from "next/server";
import { handleApiError, requireBoardAccess } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ boardId: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { boardId } = await params;
    await requireBoardAccess(boardId);

    const activities = await prisma.activityLog.findMany({
      where: { boardId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        actor: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
          },
        },
        task: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    });

    return NextResponse.json({ activities });
  } catch (error) {
    return handleApiError(error);
  }
}
