import { type OrderItem, orderItem } from "@/types/orderItem.generated.ts";
import {
  type NewOrderPropertiesDelivery,
  newOrderPropertiesDelivery,
} from "@/types/newOrderPropertiesDelivery.generated.ts";
import { type Priority, priority } from "@/types/priority.generated.ts";
import { z } from "zod";

export type NewOrder = {
  customerId: string;
  items: Array<OrderItem>;
  delivery: NewOrderPropertiesDelivery;
  priority?: Priority | undefined;
  giftWrap?: boolean | undefined;
  notes?: (string | null) | undefined;
};

export const newOrder = z.object({
  customerId: z.guid(),
  items: z.array(orderItem),
  delivery: newOrderPropertiesDelivery,
  priority: priority.optional(),
  giftWrap: z.boolean().optional(),
  notes: z.string().max(500).nullable().optional(),
});
