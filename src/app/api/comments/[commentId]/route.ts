import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireCommentAccess,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canModifyComment } from "@/lib/rbac";
import { updateCommentSchema } from "@/lib/validations/comment";

type Params = { params: Promise<{ commentId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { commentId } = await params;
    const { session, comment, board, role } =
      await requireCommentAccess(commentId);

    if (!canModifyComment(role, comment.authorId === session.user.id)) {
      throw new ApiError(
        403,
        "You can only edit your own comments unless you are an admin or owner"
      );
    }

    const body = await request.json();
    const parsed = updateCommentSchema.parse(body);

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.comment.update({
        where: { id: commentId },
        data: { content: parsed.content },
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

      await tx.board.update({
        where: { id: board.id },
        data: { updatedAt: new Date() },
      });

      return result;
    });

    return NextResponse.json({ comment: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { commentId } = await params;
    const { session, comment, board, role } =
      await requireCommentAccess(commentId);

    if (!canModifyComment(role, comment.authorId === session.user.id)) {
      throw new ApiError(
        403,
        "You can only delete your own comments unless you are an admin or owner"
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.comment.delete({
        where: { id: commentId },
      });

      await tx.board.update({
        where: { id: board.id },
        data: { updatedAt: new Date() },
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
