import { z } from "zod";

export const updateNotificationSchema = z.object({
  read: z.boolean().default(true),
});
