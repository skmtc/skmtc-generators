import { Schema } from "effect";

export const ShippingPropertiesAddress = Schema.Struct({
  line1: Schema.String,
  line2: Schema.optional(Schema.String),
  city: Schema.String,
  postcode: Schema.String,
  country: Schema.String.check(Schema.isMinLength(2), Schema.isMaxLength(2)),
});
