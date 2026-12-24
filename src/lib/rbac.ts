import type { WorkspaceRole } from "@/generated/prisma/enums";

export function canEditWorkspace(role: WorkspaceRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export function canDeleteWorkspace(role: WorkspaceRole): boolean {
  return role === "OWNER";
}

export function canTransferOwnership(role: WorkspaceRole): boolean {
  return role === "OWNER";
}

export function canLeaveWorkspace(role: WorkspaceRole): boolean {
  return role === "ADMIN" || role === "MEMBER";
}

export function canInviteMembers(role: WorkspaceRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export function canInviteWithRole(
  actorRole: WorkspaceRole,
  targetRole: WorkspaceRole
): boolean {
  if (targetRole === "OWNER") {
    return false;
  }
  if (actorRole === "OWNER") {
    return targetRole === "ADMIN" || targetRole === "MEMBER";
  }
  if (actorRole === "ADMIN") {
    return targetRole === "MEMBER";
  }
  return false;
}

export function canChangeMemberRole(
  actorRole: WorkspaceRole,
  targetCurrentRole: WorkspaceRole,
  newRole: WorkspaceRole
): boolean {
  if (actorRole !== "OWNER") {
    return false;
  }
  if (targetCurrentRole === "OWNER" || newRole === "OWNER") {
    return false;
  }
  return newRole === "ADMIN" || newRole === "MEMBER";
}

export function canRemoveMember(
  actorRole: WorkspaceRole,
  targetRole: WorkspaceRole,
  isSelf: boolean
): boolean {
  if (isSelf || targetRole === "OWNER") {
    return false;
  }
  if (actorRole === "OWNER") {
    return targetRole === "ADMIN" || targetRole === "MEMBER";
  }
  if (actorRole === "ADMIN") {
    return targetRole === "MEMBER";
  }
  return false;
}

export function canManageBoards(role: WorkspaceRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export function canManageColumns(role: WorkspaceRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export function canManageLabels(role: WorkspaceRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export function canCreateOrEditTask(role: WorkspaceRole): boolean {
  return role === "OWNER" || role === "ADMIN" || role === "MEMBER";
}

export function canDeleteTask(
  role: WorkspaceRole,
  isCreator: boolean
): boolean {
  if (role === "OWNER" || role === "ADMIN") {
    return true;
  }
  return role === "MEMBER" && isCreator;
}

export function canCreateComment(role: WorkspaceRole): boolean {
  return role === "OWNER" || role === "ADMIN" || role === "MEMBER";
}

export function canModifyComment(
  role: WorkspaceRole,
  isAuthor: boolean
): boolean {
  if (role === "OWNER" || role === "ADMIN") {
    return true;
  }
  return role === "MEMBER" && isAuthor;
}
