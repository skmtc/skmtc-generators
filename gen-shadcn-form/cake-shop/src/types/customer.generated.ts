import { z } from "zod";

export const customer = z.object({
  email: z.email(),
  phone: z.string().optional(),
  id: z.guid(),
  name: z.string(),
  birthday: z.iso.date().optional(),
  loyaltyPoints: z.number().int().optional(),
});

export type Customer = {
  email: string;
  phone?: string | undefined;
  id: string;
  name: string;
  birthday?: string | undefined;
  loyaltyPoints?: number | undefined;
};
