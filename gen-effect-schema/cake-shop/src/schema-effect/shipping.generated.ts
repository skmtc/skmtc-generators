import { ShippingPropertiesAddress } from "@/schema-effect/shippingPropertiesAddress.generated.ts";
import { Schema } from "effect";

export const Shipping = Schema.Struct({
  address: ShippingPropertiesAddress,
  courier: Schema.optional(Schema.String),
});
