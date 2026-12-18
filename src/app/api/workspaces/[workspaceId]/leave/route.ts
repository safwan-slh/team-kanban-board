import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireWorkspaceMember,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canLeaveWorkspace } from "@/lib/rbac";

type Params = { params: Promise<{ workspaceId: string }> };

export async function POST(_request: Request, { params }: Params) {
  try {
    const { workspaceId } = await params;
    const { membership, role } = await requireWorkspaceMember(workspaceId);

    if (!canLeaveWorkspace(role)) {
      throw new ApiError(
        400,
        "Transfer ownership before leaving the workspace"
      );
    }

    await prisma.workspaceMember.delete({
      where: { id: membership.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
