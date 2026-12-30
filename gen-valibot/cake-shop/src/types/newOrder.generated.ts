import * as v from "valibot";
import { orderItem } from "@/types/orderItem.generated.ts";
import { newOrderPropertiesDelivery } from "@/types/newOrderPropertiesDelivery.generated.ts";
import { priority } from "@/types/priority.generated.ts";

export const newOrder = v.object({
  customerId: v.pipe(v.string(), v.uuid()),
  items: v.array(orderItem),
  delivery: newOrderPropertiesDelivery,
  priority: v.optional(priority),
  giftWrap: v.optional(v.boolean()),
  notes: v.optional(v.nullable(v.pipe(v.string(), v.maxLength(500)))),
});
