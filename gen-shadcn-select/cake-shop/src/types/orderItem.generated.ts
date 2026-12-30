import { z } from "zod";

export const orderItem = z.object({
  cakeId: z.guid(),
  quantity: z.number().int().gte(1),
  message: z.string().optional(),
});
