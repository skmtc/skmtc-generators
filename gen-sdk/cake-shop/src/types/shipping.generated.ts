import {
  type ShippingPropertiesAddress,
  shippingPropertiesAddress,
} from "@/types/shippingPropertiesAddress.generated.ts";
import { z } from "zod";

export type Shipping = { address: ShippingPropertiesAddress; courier?: string | undefined };

export const shipping = z.object({
  address: shippingPropertiesAddress,
  courier: z.string().optional(),
});
