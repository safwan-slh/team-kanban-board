import { NextResponse } from "next/server";
import {
  ApiError,
  getOptionalSession,
  handleApiError,
  requireSession,
} from "@/lib/auth-guard";
import { createNotifications } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ token: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { token } = await params;
    const session = await getOptionalSession();

    const invitation = await prisma.workspaceInvitation.findUnique({
      where: { token },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
        invitedBy: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!invitation) {
      throw new ApiError(404, "Invitation not found");
    }

    const isExpired =
      invitation.status === "EXPIRED" ||
      invitation.expiresAt.getTime() <= Date.now();

    let isAlreadyMember = false;
    let emailMismatch = false;
    if (session) {
      const existing = await prisma.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: invitation.workspaceId,
            userId: session.user.id,
          },
        },
      });
      isAlreadyMember = Boolean(existing);
      emailMismatch = Boolean(
        invitation.email &&
          invitation.email.toLowerCase() !== session.user.email.toLowerCase()
      );
    }

    return NextResponse.json({
      invitation: {
        id: invitation.id,
        role: invitation.role,
        email: invitation.email,
        status:
          isExpired && invitation.status === "PENDING"
            ? "EXPIRED"
            : invitation.status,
        expiresAt: invitation.expiresAt,
        workspace: invitation.workspace,
        invitedBy: invitation.invitedBy,
        isAlreadyMember,
        emailMismatch,
        currentUserEmail: session?.user.email ?? null,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(_request: Request, { params }: Params) {
  try {
    const { token } = await params;
    const session = await requireSession();

    const invitation = await prisma.workspaceInvitation.findUnique({
      where: { token },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!invitation) {
      throw new ApiError(404, "Invitation not found");
    }

    if (invitation.status === "REVOKED") {
      throw new ApiError(410, "This invitation has been revoked");
    }

    if (invitation.status === "ACCEPTED") {
      const existing = await prisma.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: invitation.workspaceId,
            userId: session.user.id,
          },
        },
      });
      if (existing) {
        return NextResponse.json({ workspaceId: invitation.workspaceId });
      }
      throw new ApiError(410, "This invitation has already been used");
    }

    if (
      invitation.status === "EXPIRED" ||
      invitation.expiresAt.getTime() <= Date.now()
    ) {
      if (invitation.status === "PENDING") {
        await prisma.workspaceInvitation.update({
          where: { id: invitation.id },
          data: { status: "EXPIRED" },
        });
      }
      throw new ApiError(410, "This invitation has expired");
    }

    if (
      invitation.email &&
      invitation.email.toLowerCase() !== session.user.email.toLowerCase()
    ) {
      throw new ApiError(
        403,
        `This invitation was sent to ${invitation.email}. Please sign in with that email address.`
      );
    }

    await prisma.$transaction(async (tx) => {
      const existingMember = await tx.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: invitation.workspaceId,
            userId: session.user.id,
          },
        },
      });

      if (!existingMember) {
        await tx.workspaceMember.create({
          data: {
            workspaceId: invitation.workspaceId,
            userId: session.user.id,
            role: invitation.role,
          },
        });

        await createNotifications(tx, [
          {
            recipientId: invitation.invitedById,
            actorId: session.user.id,
            workspaceId: invitation.workspaceId,
            invitationId: invitation.id,
            type: "WORKSPACE_INVITE_ACCEPTED",
            title: `accepted your invitation to "${invitation.workspace.name}"`,
            body: `Joined as ${invitation.role}`,
          },
        ]);
      }

      if (invitation.email) {
        await tx.workspaceInvitation.update({
          where: { id: invitation.id },
          data: { status: "ACCEPTED" },
        });
      }

      await tx.notification.updateMany({
        where: {
          recipientId: session.user.id,
          invitationId: invitation.id,
          readAt: null,
        },
        data: { readAt: new Date() },
      });
    });

    return NextResponse.json({ workspaceId: invitation.workspaceId });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { token } = await params;
    const session = await requireSession();

    const invitation = await prisma.workspaceInvitation.findUnique({
      where: { token },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!invitation) {
      throw new ApiError(404, "Invitation not found");
    }

    if (
      !invitation.email ||
      invitation.email.toLowerCase() !== session.user.email.toLowerCase()
    ) {
      throw new ApiError(
        403,
        "Only the invited recipient can decline this invitation"
      );
    }

    if (invitation.status !== "PENDING") {
      throw new ApiError(400, "This invitation is no longer pending");
    }

    await prisma.$transaction(async (tx) => {
      await tx.workspaceInvitation.update({
        where: { id: invitation.id },
        data: { status: "REVOKED" },
      });

      await createNotifications(tx, [
        {
          recipientId: invitation.invitedById,
          actorId: session.user.id,
          workspaceId: invitation.workspaceId,
          invitationId: invitation.id,
          type: "WORKSPACE_INVITE_DECLINED",
          title: `declined your invitation to "${invitation.workspace.name}"`,
          body: null,
        },
      ]);

      await tx.notification.updateMany({
        where: {
          recipientId: session.user.id,
          invitationId: invitation.id,
          readAt: null,
        },
        data: { readAt: new Date() },
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
