import { z } from "zod";

export type ShippingPropertiesAddress = {
  line1: string;
  line2?: string | undefined;
  city: string;
  postcode: string;
  country: string;
};

export const shippingPropertiesAddress = z.object({
  line1: z.string(),
  line2: z.string().optional(),
  city: z.string(),
  postcode: z.string(),
  country: z.string().min(2).max(2),
});
