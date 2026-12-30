import { Schema } from "effect";
import { OrderItem } from "@/schema-effect/orderItem.generated.ts";
import { NewOrderPropertiesDelivery } from "@/schema-effect/newOrderPropertiesDelivery.generated.ts";
import { Priority } from "@/schema-effect/priority.generated.ts";

export const NewOrder = Schema.Struct({
  customerId: Schema.String.check(Schema.isGUID()),
  items: Schema.mutable(Schema.Array(OrderItem)).check(Schema.isMinLength(1)),
  delivery: NewOrderPropertiesDelivery,
  priority: Schema.optional(Priority),
  giftWrap: Schema.optional(Schema.Boolean),
  notes: Schema.optional(Schema.NullOr(Schema.String.check(Schema.isMaxLength(500)))),
});
