import { shippingPropertiesAddress } from "@/types/shippingPropertiesAddress.generated.ts";
import { z } from "zod";

export const shipping = z.object({
  address: shippingPropertiesAddress,
  courier: z.string().optional(),
});
