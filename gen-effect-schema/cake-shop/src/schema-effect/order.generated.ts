import { Schema } from "effect";
import { Customer } from "@/schema-effect/customer.generated.ts";
import { OrderItem } from "@/schema-effect/orderItem.generated.ts";
import { OrderStatus } from "@/schema-effect/orderStatus.generated.ts";
import { Priority } from "@/schema-effect/priority.generated.ts";
import { Money } from "@/schema-effect/money.generated.ts";
import { OrderPropertiesDelivery } from "@/schema-effect/orderPropertiesDelivery.generated.ts";

export const Order = Schema.Struct({
  id: Schema.String.check(Schema.isGUID()),
  customer: Customer,
  items: Schema.mutable(Schema.Array(OrderItem)).check(Schema.isMinLength(1)),
  status: OrderStatus,
  priority: Schema.optional(Priority),
  total: Money,
  delivery: OrderPropertiesDelivery,
  giftWrap: Schema.optional(Schema.Boolean),
  notes: Schema.optional(Schema.NullOr(Schema.String.check(Schema.isMaxLength(500)))),
  placedAt: Schema.String,
});
