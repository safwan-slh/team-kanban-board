import { z } from "zod";
import { BOARD_COLOR_KEYS } from "@/lib/board-colors";
import { BOARD_TEMPLATE_KEYS } from "@/lib/board-templates";

export const boardColorSchema = z.enum(BOARD_COLOR_KEYS);
export const boardTemplateSchema = z.enum(BOARD_TEMPLATE_KEYS);

export const wipLimitSchema = z
  .number()
  .int("WIP limit must be a whole number")
  .min(1, "WIP limit must be at least 1")
  .max(999, "WIP limit must be at most 999")
  .nullable();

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
  template: boardTemplateSchema.optional(),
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
  color: boardColorSchema.nullable().optional(),
  wipLimit: wipLimitSchema.optional(),
});

export const updateColumnSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Column title is required")
      .max(50, "Column title must be at most 50 characters")
      .optional(),
    color: boardColorSchema.nullable().optional(),
    wipLimit: wipLimitSchema.optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.color !== undefined ||
      data.wipLimit !== undefined,
    { message: "At least one column field must be provided" }
  );

export const createLabelSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Label name is required")
    .max(32, "Label name must be at most 32 characters"),
  color: boardColorSchema,
});

export const updateLabelSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Label name is required")
      .max(32, "Label name must be at most 32 characters")
      .optional(),
    color: boardColorSchema.optional(),
  })
  .refine((data) => data.name !== undefined || data.color !== undefined, {
    message: "At least one label field must be provided",
  });

export const reorderColumnsSchema = z.object({
  columnIds: z
    .array(z.string().uuid("Invalid column ID"))
    .min(1, "At least one column is required"),
});
