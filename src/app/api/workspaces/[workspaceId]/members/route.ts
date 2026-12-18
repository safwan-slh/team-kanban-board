import { NextResponse } from "next/server";
import { handleApiError, requireWorkspaceMember } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canInviteMembers } from "@/lib/rbac";

type Params = { params: Promise<{ workspaceId: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { workspaceId } = await params;
    const { session, role } = await requireWorkspaceMember(workspaceId);

    const [members, invitations] = await Promise.all([
      prisma.workspaceMember.findMany({
        where: { workspaceId },
        orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
        },
      }),
      canInviteMembers(role)
        ? prisma.workspaceInvitation.findMany({
            where: {
              workspaceId,
              status: "PENDING",
              expiresAt: { gt: new Date() },
            },
            orderBy: { createdAt: "desc" },
            include: {
              invitedBy: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    return NextResponse.json({
      currentUserId: session.user.id,
      currentUserRole: role,
      members: members.map((m) => ({
        id: m.id,
        userId: m.userId,
        role: m.role,
        joinedAt: m.joinedAt,
        user: m.user,
      })),
      invitations: invitations.map((inv) => ({
        id: inv.id,
        email: inv.email,
        token: inv.token,
        role: inv.role,
        status: inv.status,
        expiresAt: inv.expiresAt,
        createdAt: inv.createdAt,
        invitedBy: inv.invitedBy,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
