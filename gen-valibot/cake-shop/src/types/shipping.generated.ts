import * as v from "valibot";
import { shippingPropertiesAddress } from "@/types/shippingPropertiesAddress.generated.ts";

export const shipping = v.object({
  address: shippingPropertiesAddress,
  courier: v.optional(v.string()),
});
