import { z } from "zod";

export const createBoardSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Board title must be at least 2 characters")
    .max(80, "Board title must be at most 80 characters"),
  description: z
    .string()
    .trim()
    .max(300, "Description must be at most 300 characters")
    .optional()
    .or(z.literal("")),
});

export const updateBoardSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Board title must be at least 2 characters")
    .max(80, "Board title must be at most 80 characters"),
  description: z
    .string()
    .trim()
    .max(300, "Description must be at most 300 characters")
    .nullable()
    .optional(),
});

export const createColumnSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Column title is required")
    .max(50, "Column title must be at most 50 characters"),
});

export const updateColumnSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Column title is required")
    .max(50, "Column title must be at most 50 characters"),
});

export const reorderColumnsSchema = z.object({
  columnIds: z
    .array(z.string().uuid("Invalid column ID"))
    .min(1, "At least one column is required"),
});
