import { z } from "zod";

export const createTaskSchema = z.object({
  columnId: z.string().uuid("Invalid column ID"),
  title: z
    .string()
    .trim()
    .min(1, "Task title is required")
    .max(150, "Task title must be at most 150 characters"),
  description: z
    .string()
    .trim()
    .max(5000, "Description is too long")
    .optional()
    .or(z.literal("")),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  dueDate: z.string().datetime().nullable().optional().or(z.literal("")),
  assigneeId: z.string().min(1).nullable().optional().or(z.literal("")),
  labelIds: z.array(z.string().uuid("Invalid label ID")).max(20).optional(),
});

export const updateTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required")
    .max(150, "Task title must be at most 150 characters")
    .optional(),
  description: z
    .string()
    .trim()
    .max(5000, "Description is too long")
    .nullable()
    .optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  dueDate: z.string().datetime().nullable().optional().or(z.literal("")),
  assigneeId: z.string().min(1).nullable().optional().or(z.literal("")),
  labelIds: z.array(z.string().uuid("Invalid label ID")).max(20).optional(),
});

export const moveTaskSchema = z.object({
  targetColumnId: z.string().uuid("Invalid target column ID"),
  prevPosition: z.number().finite().nullable().optional(),
  nextPosition: z.number().finite().nullable().optional(),
});

export const createSubtaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Subtask title is required")
    .max(200, "Subtask title must be at most 200 characters"),
});

export const updateSubtaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Subtask title is required")
      .max(200, "Subtask title must be at most 200 characters")
      .optional(),
    completed: z.boolean().optional(),
  })
  .refine(
    (data) => data.title !== undefined || data.completed !== undefined,
    { message: "At least one subtask field must be provided" }
  );
