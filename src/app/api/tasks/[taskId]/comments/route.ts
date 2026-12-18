import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/activity";
import {
  ApiError,
  handleApiError,
  requireTaskAccess,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canCreateComment } from "@/lib/rbac";
import { createCommentSchema } from "@/lib/validations/comment";

type Params = { params: Promise<{ taskId: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const { taskId } = await params;
    const { session, task, board, role } = await requireTaskAccess(taskId);

    if (!canCreateComment(role)) {
      throw new ApiError(403, "You do not have permission to comment");
    }

    const body = await request.json();
    const parsed = createCommentSchema.parse(body);

    const comment = await prisma.$transaction(async (tx) => {
      const created = await tx.comment.create({
        data: {
          taskId,
          authorId: session.user.id,
          content: parsed.content,
        },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
        },
      });

      await recordActivity(tx, {
        boardId: board.id,
        taskId,
        actorId: session.user.id,
        action: "COMMENT_ADDED",
        metadata: {
          taskTitle: task.title,
        },
      });

      return created;
    });

    return NextResponse.json({ comment }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
