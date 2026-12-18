import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireWorkspaceMember,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canChangeMemberRole, canRemoveMember } from "@/lib/rbac";
import { updateMemberRoleSchema } from "@/lib/validations/workspace";

type Params = { params: Promise<{ workspaceId: string; memberId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { workspaceId, memberId } = await params;
    const { role: actorRole } = await requireWorkspaceMember(workspaceId);

    const target = await prisma.workspaceMember.findFirst({
      where: {
        id: memberId,
        workspaceId,
      },
    });

    if (!target) {
      throw new ApiError(404, "Member not found");
    }

    const body = await request.json();
    const parsed = updateMemberRoleSchema.parse(body);

    if (!canChangeMemberRole(actorRole, target.role, parsed.role)) {
      throw new ApiError(
        403,
        "You do not have permission to change this member's role"
      );
    }

    const updated = await prisma.workspaceMember.update({
      where: { id: target.id },
      data: { role: parsed.role },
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
    });

    return NextResponse.json({ member: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { workspaceId, memberId } = await params;
    const { session, role: actorRole } =
      await requireWorkspaceMember(workspaceId);

    const target = await prisma.workspaceMember.findFirst({
      where: {
        id: memberId,
        workspaceId,
      },
    });

    if (!target) {
      throw new ApiError(404, "Member not found");
    }

    const isSelf = target.userId === session.user.id;
    if (!canRemoveMember(actorRole, target.role, isSelf)) {
      throw new ApiError(
        403,
        "You do not have permission to remove this member"
      );
    }

    await prisma.workspaceMember.delete({
      where: { id: target.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
