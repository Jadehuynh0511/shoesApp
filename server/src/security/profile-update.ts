import { z } from "zod";

export const profileUpdateBody = z.object({
  token: z.string().optional(),
  name: z.string().trim().max(100)
    .nullable()
    .transform((value) => value || null),
  phone: z.union([z.string().trim().min(6).max(20), z.literal("")])
    .nullable()
    .transform((value) => value || null),
  address: z.string().trim().max(255)
    .nullable()
    .transform((value) => value || null)
});
