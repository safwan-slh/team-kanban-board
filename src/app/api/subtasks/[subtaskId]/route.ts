import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireSubtaskAccess,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canCreateOrEditTask } from "@/lib/rbac";
import { updateSubtaskSchema } from "@/lib/validations/task";

type Params = { params: Promise<{ subtaskId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { subtaskId } = await params;
    const { role } = await requireSubtaskAccess(subtaskId);

    if (!canCreateOrEditTask(role)) {
      throw new ApiError(403, "You do not have permission to edit subtasks");
    }

    const body = await request.json();
    const parsed = updateSubtaskSchema.parse(body);

    const subtask = await prisma.subtask.update({
      where: { id: subtaskId },
      data: {
        title: parsed.title,
        completed: parsed.completed,
      },
    });

    return NextResponse.json({ subtask });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { subtaskId } = await params;
    const { role } = await requireSubtaskAccess(subtaskId);

    if (!canCreateOrEditTask(role)) {
      throw new ApiError(403, "You do not have permission to delete subtasks");
    }

    await prisma.subtask.delete({
      where: { id: subtaskId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
