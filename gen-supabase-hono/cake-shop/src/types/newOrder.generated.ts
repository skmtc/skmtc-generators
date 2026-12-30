import { z } from "zod";
import { orderItem } from "@/types/orderItem.generated.ts";
import { newOrderPropertiesDelivery } from "@/types/newOrderPropertiesDelivery.generated.ts";
import { priority } from "@/types/priority.generated.ts";

export const newOrder = z.object({
  customerId: z.guid(),
  items: z.array(orderItem),
  delivery: newOrderPropertiesDelivery,
  priority: priority.optional(),
  giftWrap: z.boolean().optional(),
  notes: z.string().max(500).nullable().optional(),
});
