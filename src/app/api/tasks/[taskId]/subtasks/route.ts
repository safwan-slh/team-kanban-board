import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireTaskAccess,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canCreateOrEditTask } from "@/lib/rbac";
import { createSubtaskSchema } from "@/lib/validations/task";

type Params = { params: Promise<{ taskId: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const { taskId } = await params;
    const { role } = await requireTaskAccess(taskId);

    if (!canCreateOrEditTask(role)) {
      throw new ApiError(403, "You do not have permission to add subtasks");
    }

    const body = await request.json();
    const parsed = createSubtaskSchema.parse(body);

    const subtask = await prisma.$transaction(async (tx) => {
      const lastSubtask = await tx.subtask.findFirst({
        where: { taskId },
        orderBy: { position: "desc" },
        select: { position: true },
      });

      const nextPosition = lastSubtask ? lastSubtask.position + 1 : 0;

      return tx.subtask.create({
        data: {
          taskId,
          title: parsed.title,
          position: nextPosition,
        },
      });
    });

    return NextResponse.json({ subtask }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
