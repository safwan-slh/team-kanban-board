import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireWorkspaceMember,
} from "@/lib/auth-guard";
import { createNotifications } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { canInviteMembers, canInviteWithRole } from "@/lib/rbac";
import { createInvitationSchema } from "@/lib/validations/workspace";

type Params = { params: Promise<{ workspaceId: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { workspaceId } = await params;
    const { role } = await requireWorkspaceMember(workspaceId);

    if (!canInviteMembers(role)) {
      throw new ApiError(403, "You do not have permission to view invitations");
    }

    const invitations = await prisma.workspaceInvitation.findMany({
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
    });

    return NextResponse.json({ invitations });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { workspaceId } = await params;
    const { session, workspace, role: actorRole } =
      await requireWorkspaceMember(workspaceId);

    const body = await request.json();
    const parsed = createInvitationSchema.parse(body);

    if (!canInviteWithRole(actorRole, parsed.role)) {
      throw new ApiError(
        403,
        actorRole === "ADMIN"
          ? "Admins can only invite members with the MEMBER role"
          : "You do not have permission to invite members"
      );
    }

    const normalizedEmail =
      parsed.email && parsed.email.length > 0
        ? parsed.email.toLowerCase()
        : null;

    if (normalizedEmail) {
      const existingMember = await prisma.workspaceMember.findFirst({
        where: {
          workspaceId,
          user: {
            email: normalizedEmail,
          },
        },
      });
      if (existingMember) {
        throw new ApiError(
          409,
          "This user is already a member of the workspace"
        );
      }

      const existingPending = await prisma.workspaceInvitation.findFirst({
        where: {
          workspaceId,
          email: normalizedEmail,
          status: "PENDING",
          expiresAt: { gt: new Date() },
        },
        include: {
          invitedBy: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });
      if (existingPending) {
        return NextResponse.json({ invitation: existingPending });
      }
    }

    const token = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const invitation = await prisma.$transaction(async (tx) => {
      const created = await tx.workspaceInvitation.create({
        data: {
          workspaceId,
          email: normalizedEmail,
          token,
          role: parsed.role,
          invitedById: session.user.id,
          expiresAt,
        },
        include: {
          invitedBy: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      if (normalizedEmail) {
        const invitedUser = await tx.user.findFirst({
          where: {
            email: {
              equals: normalizedEmail,
              mode: "insensitive",
            },
          },
          select: { id: true },
        });

        if (invitedUser) {
          await createNotifications(tx, [
            {
              recipientId: invitedUser.id,
              actorId: session.user.id,
              workspaceId,
              invitationId: created.id,
              type: "WORKSPACE_INVITE",
              title: `invited you to join "${workspace.name}"`,
              body: `Role: ${parsed.role}`,
            },
          ]);
        }
      }

      return created;
    });

    return NextResponse.json({ invitation }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
