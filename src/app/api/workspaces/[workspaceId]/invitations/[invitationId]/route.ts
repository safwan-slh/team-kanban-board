import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireWorkspaceMember,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canInviteMembers } from "@/lib/rbac";

type Params = {
  params: Promise<{ workspaceId: string; invitationId: string }>;
};

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { workspaceId, invitationId } = await params;
    const { role } = await requireWorkspaceMember(workspaceId);

    if (!canInviteMembers(role)) {
      throw new ApiError(
        403,
        "You do not have permission to revoke invitations"
      );
    }

    const invitation = await prisma.workspaceInvitation.findFirst({
      where: {
        id: invitationId,
        workspaceId,
      },
    });

    if (!invitation) {
      throw new ApiError(404, "Invitation not found");
    }

    await prisma.workspaceInvitation.update({
      where: { id: invitation.id },
      data: { status: "REVOKED" },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
