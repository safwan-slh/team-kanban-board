import { z } from "zod";

const AVATAR_DATA_URL_REGEX =
  /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
const MAX_AVATAR_DATA_URL_LENGTH = 100_000;

function isValidAvatarImage(value: string): boolean {
  if (value.startsWith("data:")) {
    return (
      value.length <= MAX_AVATAR_DATA_URL_LENGTH &&
      AVATAR_DATA_URL_REGEX.test(value)
    );
  }
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(60, "Name must be at most 60 characters"),
  image: z
    .string()
    .trim()
    .refine((val) => val === "" || isValidAvatarImage(val), {
      message: "Avatar must be a valid image upload (PNG, JPG, or WebP)",
    })
    .nullable()
    .optional(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(128, "New password is too long"),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
