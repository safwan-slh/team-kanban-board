import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireWorkspaceMember,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { canDeleteWorkspace, canEditWorkspace } from "@/lib/rbac";
import { updateWorkspaceSchema } from "@/lib/validations/workspace";

type Params = { params: Promise<{ workspaceId: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { workspaceId } = await params;
    const { workspace, role } = await requireWorkspaceMember(workspaceId);

    return NextResponse.json({
      workspace: {
        ...workspace,
        role,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { workspaceId } = await params;
    const { role } = await requireWorkspaceMember(workspaceId);

    if (!canEditWorkspace(role)) {
      throw new ApiError(
        403,
        "Only workspace owners and admins can edit workspace settings"
      );
    }

    const body = await request.json();
    const parsed = updateWorkspaceSchema.parse(body);

    const workspace = await prisma.workspace.update({
      where: { id: workspaceId },
      data: { name: parsed.name },
      select: {
        id: true,
        name: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ workspace });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { workspaceId } = await params;
    const { role } = await requireWorkspaceMember(workspaceId);

    if (!canDeleteWorkspace(role)) {
      throw new ApiError(403, "Only the workspace owner can delete it");
    }

    await prisma.workspace.delete({
      where: { id: workspaceId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
