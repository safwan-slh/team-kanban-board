import "server-only";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function handleApiError(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: error.issues[0]?.message || "Invalid request payload",
        issues: error.issues,
      },
      { status: 400 }
    );
  }
  console.error("Unexpected API error:", error);
  return NextResponse.json(
    { error: "Internal server error" },
    { status: 500 }
  );
}

export async function getOptionalSession() {
  return auth.api.getSession({
    headers: await headers(),
  });
}

export async function requireSession() {
  const session = await getOptionalSession();
  if (!session) {
    throw new ApiError(401, "Unauthorized");
  }
  return session;
}

export async function requireWorkspaceMember(workspaceId: string) {
  const session = await requireSession();
  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId,
        userId: session.user.id,
      },
    },
    include: {
      workspace: {
        select: {
          id: true,
          name: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!membership) {
    throw new ApiError(403, "You do not have access to this workspace");
  }

  return {
    session,
    membership,
    workspace: membership.workspace,
    role: membership.role,
  };
}

export async function requireBoardAccess(boardId: string) {
  const session = await requireSession();
  const board = await prisma.board.findUnique({
    where: { id: boardId },
    select: {
      id: true,
      workspaceId: true,
      title: true,
      description: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!board) {
    throw new ApiError(404, "Board not found");
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: board.workspaceId,
        userId: session.user.id,
      },
    },
  });

  if (!membership) {
    throw new ApiError(403, "You do not have access to this board");
  }

  return {
    session,
    board,
    membership,
    role: membership.role,
  };
}

export async function requireColumnAccess(columnId: string) {
  const session = await requireSession();
  const column = await prisma.column.findUnique({
    where: { id: columnId },
    include: {
      board: {
        select: {
          id: true,
          workspaceId: true,
          title: true,
        },
      },
    },
  });

  if (!column) {
    throw new ApiError(404, "Column not found");
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: column.board.workspaceId,
        userId: session.user.id,
      },
    },
  });

  if (!membership) {
    throw new ApiError(403, "You do not have access to this column");
  }

  return {
    session,
    column,
    board: column.board,
    membership,
    role: membership.role,
  };
}

export async function requireTaskAccess(taskId: string) {
  const session = await requireSession();
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      column: {
        include: {
          board: {
            select: {
              id: true,
              workspaceId: true,
              title: true,
            },
          },
        },
      },
    },
  });

  if (!task) {
    throw new ApiError(404, "Task not found");
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: task.column.board.workspaceId,
        userId: session.user.id,
      },
    },
  });

  if (!membership) {
    throw new ApiError(403, "You do not have access to this task");
  }

  return {
    session,
    task,
    column: task.column,
    board: task.column.board,
    membership,
    role: membership.role,
  };
}

export async function requireCommentAccess(commentId: string) {
  const session = await requireSession();
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    include: {
      task: {
        include: {
          column: {
            include: {
              board: {
                select: {
                  id: true,
                  workspaceId: true,
                  title: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!comment) {
    throw new ApiError(404, "Comment not found");
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: comment.task.column.board.workspaceId,
        userId: session.user.id,
      },
    },
  });

  if (!membership) {
    throw new ApiError(403, "You do not have access to this comment");
  }

  return {
    session,
    comment,
    task: comment.task,
    board: comment.task.column.board,
    membership,
    role: membership.role,
  };
}

export async function requireLabelAccess(labelId: string) {
  const session = await requireSession();
  const label = await prisma.label.findUnique({
    where: { id: labelId },
    include: {
      board: {
        select: {
          id: true,
          workspaceId: true,
          title: true,
        },
      },
    },
  });

  if (!label) {
    throw new ApiError(404, "Label not found");
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: label.board.workspaceId,
        userId: session.user.id,
      },
    },
  });

  if (!membership) {
    throw new ApiError(403, "You do not have access to this label");
  }

  return {
    session,
    label,
    board: label.board,
    membership,
    role: membership.role,
  };
}

export async function requireSubtaskAccess(subtaskId: string) {
  const session = await requireSession();
  const subtask = await prisma.subtask.findUnique({
    where: { id: subtaskId },
    include: {
      task: {
        include: {
          column: {
            include: {
              board: {
                select: {
                  id: true,
                  workspaceId: true,
                  title: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!subtask) {
    throw new ApiError(404, "Subtask not found");
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: subtask.task.column.board.workspaceId,
        userId: session.user.id,
      },
    },
  });

  if (!membership) {
    throw new ApiError(403, "You do not have access to this subtask");
  }

  return {
    session,
    subtask,
    task: subtask.task,
    board: subtask.task.column.board,
    membership,
    role: membership.role,
  };
}
