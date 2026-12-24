import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getOptionalSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getOptionalSession();
  if (!session) {
    redirect("/login");
  }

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

  const initialWorkspaces = memberships.map((m) => {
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
      joinedAt: m.joinedAt.toISOString(),
      createdAt: m.workspace.createdAt.toISOString(),
      updatedAt: updatedAt.toISOString(),
      memberCount: m.workspace._count.members,
      boardCount: m.workspace._count.boards,
    };
  });

  const initialPendingInvitations = pendingInvitations.map((inv) => ({
    id: inv.id,
    token: inv.token,
    role: inv.role,
    expiresAt: inv.expiresAt.toISOString(),
    workspace: inv.workspace,
    invitedBy: inv.invitedBy,
  }));

  return (
    <DashboardShell
      user={{
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        image: session.user.image ?? null,
      }}
      initialWorkspaces={initialWorkspaces}
      initialPendingInvitations={initialPendingInvitations}
    >
      {children}
    </DashboardShell>
  );
}
