import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireWorkspaceMember,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canTransferOwnership } from "@/lib/rbac";
import { transferOwnershipSchema } from "@/lib/validations/workspace";

type Params = { params: Promise<{ workspaceId: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const { workspaceId } = await params;
    const { membership, role } = await requireWorkspaceMember(workspaceId);

    if (!canTransferOwnership(role)) {
      throw new ApiError(403, "Only the workspace owner can transfer ownership");
    }

    const body = await request.json();
    const parsed = transferOwnershipSchema.parse(body);

    const target = await prisma.workspaceMember.findFirst({
      where: {
        id: parsed.targetMemberId,
        workspaceId,
      },
    });

    if (!target) {
      throw new ApiError(404, "Target member not found in this workspace");
    }

    if (target.id === membership.id) {
      throw new ApiError(400, "You are already the owner of this workspace");
    }

    await prisma.$transaction([
      prisma.workspaceMember.update({
        where: { id: target.id },
        data: { role: "OWNER" },
      }),
      prisma.workspaceMember.update({
        where: { id: membership.id },
        data: { role: "ADMIN" },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
