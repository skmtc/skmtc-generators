import { z } from "zod";
import { customer } from "@/types/customer.generated.ts";
import { orderItem } from "@/types/orderItem.generated.ts";
import { orderStatus } from "@/types/orderStatus.generated.ts";
import { priority } from "@/types/priority.generated.ts";
import { money } from "@/types/money.generated.ts";
import { orderPropertiesDelivery } from "@/types/orderPropertiesDelivery.generated.ts";

export const order = z.object({
  id: z.guid(),
  customer: customer,
  items: z.array(orderItem),
  status: orderStatus,
  priority: priority.optional(),
  total: money,
  delivery: orderPropertiesDelivery,
  giftWrap: z.boolean().optional(),
  notes: z.string().max(500).nullable().optional(),
  placedAt: z.iso.datetime({ offset: true }),
});
