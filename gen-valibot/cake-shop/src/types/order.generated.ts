import * as v from "valibot";
import { customer } from "@/types/customer.generated.ts";
import { orderItem } from "@/types/orderItem.generated.ts";
import { orderStatus } from "@/types/orderStatus.generated.ts";
import { priority } from "@/types/priority.generated.ts";
import { money } from "@/types/money.generated.ts";
import { orderPropertiesDelivery } from "@/types/orderPropertiesDelivery.generated.ts";

export const order = v.object({
  id: v.pipe(v.string(), v.uuid()),
  customer: customer,
  items: v.array(orderItem),
  status: orderStatus,
  priority: v.optional(priority),
  total: money,
  delivery: orderPropertiesDelivery,
  giftWrap: v.optional(v.boolean()),
  notes: v.optional(v.nullable(v.pipe(v.string(), v.maxLength(500)))),
  placedAt: v.pipe(v.string(), v.isoTimestamp()),
});
