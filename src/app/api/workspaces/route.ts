import { NextResponse } from "next/server";
import { handleApiError, requireSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { createWorkspaceSchema } from "@/lib/validations/workspace";

export async function GET() {
  try {
    const session = await requireSession();

    const [memberships, pendingInvitations] = await Promise.all([
      prisma.workspaceMember.findMany({
        where: { userId: session.user.id },
        orderBy: { joinedAt: "asc" },
        include: {
          workspace: {
            include: {
              _count: {
                select: {
                  members: true,
                  boards: true,
                },
              },
              boards: {
                select: {
                  updatedAt: true,
                },
                orderBy: {
                  updatedAt: "desc",
                },
                take: 1,
              },
            },
          },
        },
      }),
      prisma.workspaceInvitation.findMany({
        where: {
          email: session.user.email.toLowerCase(),
          status: "PENDING",
          expiresAt: { gt: new Date() },
          workspace: {
            members: {
              none: {
                userId: session.user.id,
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        include: {
          workspace: {
            select: {
              id: true,
              name: true,
            },
          },
          invitedBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      }),
    ]);

    return NextResponse.json({
      workspaces: memberships.map((m) => {
        const latestBoardUpdatedAt = m.workspace.boards[0]?.updatedAt;
        const updatedAt =
          latestBoardUpdatedAt &&
          latestBoardUpdatedAt.getTime() > m.workspace.updatedAt.getTime()
            ? latestBoardUpdatedAt
            : m.workspace.updatedAt;

        return {
          id: m.workspace.id,
          name: m.workspace.name,
          role: m.role,
          joinedAt: m.joinedAt,
          createdAt: m.workspace.createdAt,
          updatedAt,
          memberCount: m.workspace._count.members,
          boardCount: m.workspace._count.boards,
        };
      }),
      pendingInvitations: pendingInvitations.map((inv) => ({
        id: inv.id,
        token: inv.token,
        role: inv.role,
        expiresAt: inv.expiresAt,
        workspace: inv.workspace,
        invitedBy: inv.invitedBy,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = await request.json();
    const parsed = createWorkspaceSchema.parse(body);

    const workspace = await prisma.$transaction(async (tx) => {
      return tx.workspace.create({
        data: {
          name: parsed.name,
          members: {
            create: {
              userId: session.user.id,
              role: "OWNER",
            },
          },
        },
        include: {
          _count: {
            select: {
              members: true,
              boards: true,
            },
          },
        },
      });
    });

    return NextResponse.json(
      {
        workspace: {
          id: workspace.id,
          name: workspace.name,
          role: "OWNER" as const,
          createdAt: workspace.createdAt,
          updatedAt: workspace.updatedAt,
          memberCount: workspace._count.members,
          boardCount: workspace._count.boards,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
