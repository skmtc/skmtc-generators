import { Schema } from "effect";

export const OrderItem = Schema.Struct({
  cakeId: Schema.String.check(Schema.isGUID()),
  quantity: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  message: Schema.optional(Schema.String),
});
