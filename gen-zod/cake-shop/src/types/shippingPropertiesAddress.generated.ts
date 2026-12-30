import { z } from "zod";

export const shippingPropertiesAddress = z.object({
  line1: z.string(),
  line2: z.string().optional(),
  city: z.string(),
  postcode: z.string(),
  country: z.string().min(2).max(2),
});
