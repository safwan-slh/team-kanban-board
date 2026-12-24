import { describe, expect, it } from "vitest";
import {
  createColumnSchema,
  createLabelSchema,
  reorderColumnsSchema,
  updateColumnSchema,
  updateLabelSchema,
} from "@/lib/validations/board";
import { createCommentSchema } from "@/lib/validations/comment";
import { changePasswordSchema, updateProfileSchema } from "@/lib/validations/profile";
import {
  createSubtaskSchema,
  createTaskSchema,
  moveTaskSchema,
  updateSubtaskSchema,
} from "@/lib/validations/task";
import {
  createInvitationSchema,
  createWorkspaceSchema,
} from "@/lib/validations/workspace";

describe("Zod Validation Schemas", () => {
  it("validates workspace creation and invitations", () => {
    expect(createWorkspaceSchema.safeParse({ name: "Acme" }).success).toBe(true);
    expect(createWorkspaceSchema.safeParse({ name: "A" }).success).toBe(false);

    expect(
      createInvitationSchema.safeParse({ role: "MEMBER", email: "" }).success
    ).toBe(true);
    expect(
      createInvitationSchema.safeParse({
        role: "ADMIN",
        email: "alex@example.com",
      }).success
    ).toBe(true);
    expect(
      createInvitationSchema.safeParse({
        role: "OWNER",
        email: "alex@example.com",
      }).success
    ).toBe(false);
    expect(
      createInvitationSchema.safeParse({
        role: "MEMBER",
        email: "not-an-email",
      }).success
    ).toBe(false);
  });

  it("validates columns, WIP limits, labels, and column reordering", () => {
    expect(createColumnSchema.safeParse({ title: "To Do" }).success).toBe(true);
    expect(
      createColumnSchema.safeParse({
        title: "In Progress",
        color: "blue",
        wipLimit: 5,
      }).success
    ).toBe(true);
    expect(
      createColumnSchema.safeParse({
        title: "In Progress",
        color: "neon-pink",
      }).success
    ).toBe(false);
    expect(
      createColumnSchema.safeParse({
        title: "In Progress",
        wipLimit: 0,
      }).success
    ).toBe(false);
    expect(createColumnSchema.safeParse({ title: "   " }).success).toBe(false);

    expect(updateColumnSchema.safeParse({ wipLimit: 3 }).success).toBe(true);
    expect(updateColumnSchema.safeParse({ color: null }).success).toBe(true);
    expect(updateColumnSchema.safeParse({}).success).toBe(false);

    expect(
      createLabelSchema.safeParse({ name: "Bug", color: "rose" }).success
    ).toBe(true);
    expect(
      createLabelSchema.safeParse({ name: "   ", color: "rose" }).success
    ).toBe(false);
    expect(updateLabelSchema.safeParse({ color: "emerald" }).success).toBe(true);
    expect(updateLabelSchema.safeParse({}).success).toBe(false);

    const uuid1 = "550e8400-e29b-41d4-a716-446655440000";
    expect(reorderColumnsSchema.safeParse({ columnIds: [uuid1] }).success).toBe(
      true
    );
    expect(reorderColumnsSchema.safeParse({ columnIds: [] }).success).toBe(
      false
    );
    expect(
      reorderColumnsSchema.safeParse({ columnIds: ["not-a-uuid"] }).success
    ).toBe(false);
  });

  it("validates tasks and move payloads", () => {
    const colId = "550e8400-e29b-41d4-a716-446655440000";
    expect(
      createTaskSchema.safeParse({
        columnId: colId,
        title: "Ship Kanban",
        priority: "HIGH",
      }).success
    ).toBe(true);
    expect(
      createTaskSchema.safeParse({
        columnId: colId,
        title: "",
      }).success
    ).toBe(false);

    expect(
      moveTaskSchema.safeParse({
        targetColumnId: colId,
        prevPosition: 1024,
        nextPosition: null,
      }).success
    ).toBe(true);
    expect(
      moveTaskSchema.safeParse({
        targetColumnId: "bad",
      }).success
    ).toBe(false);

    expect(
      createSubtaskSchema.safeParse({ title: "Write unit tests" }).success
    ).toBe(true);
    expect(createSubtaskSchema.safeParse({ title: "   " }).success).toBe(false);
    expect(updateSubtaskSchema.safeParse({ completed: true }).success).toBe(
      true
    );
    expect(
      updateSubtaskSchema.safeParse({ title: "Updated item" }).success
    ).toBe(true);
    expect(updateSubtaskSchema.safeParse({}).success).toBe(false);
  });

  it("validates comments and profile updates", () => {
    expect(createCommentSchema.safeParse({ content: "Looks good!" }).success).toBe(
      true
    );
    expect(createCommentSchema.safeParse({ content: "   " }).success).toBe(false);

    expect(
      updateProfileSchema.safeParse({
        name: "Alex Rivera",
        image: "https://example.com/avatar.png",
      }).success
    ).toBe(true);
    expect(
      updateProfileSchema.safeParse({
        name: "Alex Rivera",
        image: "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ",
      }).success
    ).toBe(true);
    expect(
      updateProfileSchema.safeParse({
        name: "Alex Rivera",
        image: "",
      }).success
    ).toBe(true);
    expect(
      updateProfileSchema.safeParse({
        name: "Alex Rivera",
        image: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
      }).success
    ).toBe(false);
    expect(
      updateProfileSchema.safeParse({
        name: "Alex Rivera",
        image: "not-a-url",
      }).success
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "oldpassword",
        newPassword: "newpassword123",
        confirmPassword: "mismatch",
      }).success
    ).toBe(false);
  });
});
