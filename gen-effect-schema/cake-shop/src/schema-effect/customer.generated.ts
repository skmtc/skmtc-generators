import { Schema } from "effect";

export const Customer = Schema.Struct({
  email: Schema.String,
  phone: Schema.optional(Schema.String),
  id: Schema.String.check(Schema.isGUID()),
  name: Schema.String,
  birthday: Schema.optional(Schema.String),
  loyaltyPoints: Schema.optional(Schema.Int),
});
