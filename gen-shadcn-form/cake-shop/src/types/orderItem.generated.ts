import { z } from "zod";

export type OrderItem = { cakeId: string; quantity: number; message?: string | undefined };

export const orderItem = z.object({
  cakeId: z.guid(),
  quantity: z.number().int().gte(1),
  message: z.string().optional(),
});
