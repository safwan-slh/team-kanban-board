import { describe, expect, it } from "vitest";
import {
  canChangeMemberRole,
  canCreateComment,
  canCreateOrEditTask,
  canDeleteTask,
  canDeleteWorkspace,
  canEditWorkspace,
  canInviteMembers,
  canInviteWithRole,
  canLeaveWorkspace,
  canManageBoards,
  canManageColumns,
  canManageLabels,
  canModifyComment,
  canRemoveMember,
  canTransferOwnership,
} from "@/lib/rbac";

describe("RBAC Permission Matrix", () => {
  it("enforces workspace settings, deletion, transfer, and leave rules", () => {
    expect(canEditWorkspace("OWNER")).toBe(true);
    expect(canEditWorkspace("ADMIN")).toBe(true);
    expect(canEditWorkspace("MEMBER")).toBe(false);

    expect(canDeleteWorkspace("OWNER")).toBe(true);
    expect(canDeleteWorkspace("ADMIN")).toBe(false);
    expect(canDeleteWorkspace("MEMBER")).toBe(false);

    expect(canTransferOwnership("OWNER")).toBe(true);
    expect(canTransferOwnership("ADMIN")).toBe(false);
    expect(canTransferOwnership("MEMBER")).toBe(false);

    // Owner cannot leave without transferring ownership first
    expect(canLeaveWorkspace("OWNER")).toBe(false);
    expect(canLeaveWorkspace("ADMIN")).toBe(true);
    expect(canLeaveWorkspace("MEMBER")).toBe(true);
  });

  it("prevents privilege escalation on member invitations", () => {
    expect(canInviteMembers("OWNER")).toBe(true);
    expect(canInviteMembers("ADMIN")).toBe(true);
    expect(canInviteMembers("MEMBER")).toBe(false);

    // Nobody can invite as OWNER
    expect(canInviteWithRole("OWNER", "OWNER")).toBe(false);
    expect(canInviteWithRole("ADMIN", "OWNER")).toBe(false);

    // OWNER can invite ADMIN and MEMBER
    expect(canInviteWithRole("OWNER", "ADMIN")).toBe(true);
    expect(canInviteWithRole("OWNER", "MEMBER")).toBe(true);

    // ADMIN can only invite MEMBER (cannot escalate to ADMIN)
    expect(canInviteWithRole("ADMIN", "ADMIN")).toBe(false);
    expect(canInviteWithRole("ADMIN", "MEMBER")).toBe(true);

    // MEMBER cannot invite anyone
    expect(canInviteWithRole("MEMBER", "MEMBER")).toBe(false);
  });

  it("enforces role changes and member removal rules", () => {
    // Only OWNER can switch ADMIN <-> MEMBER
    expect(canChangeMemberRole("OWNER", "MEMBER", "ADMIN")).toBe(true);
    expect(canChangeMemberRole("OWNER", "ADMIN", "MEMBER")).toBe(true);
    expect(canChangeMemberRole("OWNER", "OWNER", "ADMIN")).toBe(false);
    expect(canChangeMemberRole("OWNER", "ADMIN", "OWNER")).toBe(false);
    expect(canChangeMemberRole("ADMIN", "MEMBER", "ADMIN")).toBe(false);
    expect(canChangeMemberRole("MEMBER", "MEMBER", "ADMIN")).toBe(false);

    // Removal rules
    expect(canRemoveMember("OWNER", "ADMIN", false)).toBe(true);
    expect(canRemoveMember("OWNER", "MEMBER", false)).toBe(true);
    expect(canRemoveMember("OWNER", "OWNER", true)).toBe(false);
    expect(canRemoveMember("ADMIN", "MEMBER", false)).toBe(true);
    expect(canRemoveMember("ADMIN", "ADMIN", false)).toBe(false);
    expect(canRemoveMember("ADMIN", "OWNER", false)).toBe(false);
    expect(canRemoveMember("ADMIN", "ADMIN", true)).toBe(false);
    expect(canRemoveMember("MEMBER", "MEMBER", false)).toBe(false);
  });

  it("enforces board, column, task, and comment permissions", () => {
    expect(canManageBoards("OWNER")).toBe(true);
    expect(canManageBoards("ADMIN")).toBe(true);
    expect(canManageBoards("MEMBER")).toBe(false);

    expect(canManageColumns("OWNER")).toBe(true);
    expect(canManageColumns("ADMIN")).toBe(true);
    expect(canManageColumns("MEMBER")).toBe(false);

    expect(canManageLabels("OWNER")).toBe(true);
    expect(canManageLabels("ADMIN")).toBe(true);
    expect(canManageLabels("MEMBER")).toBe(false);

    expect(canCreateOrEditTask("OWNER")).toBe(true);
    expect(canCreateOrEditTask("ADMIN")).toBe(true);
    expect(canCreateOrEditTask("MEMBER")).toBe(true);

    // Task deletion: OWNER/ADMIN any task; MEMBER only own task
    expect(canDeleteTask("OWNER", false)).toBe(true);
    expect(canDeleteTask("ADMIN", false)).toBe(true);
    expect(canDeleteTask("MEMBER", true)).toBe(true);
    expect(canDeleteTask("MEMBER", false)).toBe(false);

    // Comment create & modify
    expect(canCreateComment("MEMBER")).toBe(true);
    expect(canModifyComment("OWNER", false)).toBe(true);
    expect(canModifyComment("ADMIN", false)).toBe(true);
    expect(canModifyComment("MEMBER", true)).toBe(true);
    expect(canModifyComment("MEMBER", false)).toBe(false);
  });
});
