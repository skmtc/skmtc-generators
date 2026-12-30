import { z } from "zod";
import { customer, type Customer } from "@/types/customer.generated.ts";
import { orderItem, type OrderItem } from "@/types/orderItem.generated.ts";
import { orderStatus, type OrderStatus } from "@/types/orderStatus.generated.ts";
import { priority, type Priority } from "@/types/priority.generated.ts";
import { money, type Money } from "@/types/money.generated.ts";
import {
  orderPropertiesDelivery,
  type OrderPropertiesDelivery,
} from "@/types/orderPropertiesDelivery.generated.ts";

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

export type Order = {
  id: string;
  customer: Customer;
  items: Array<OrderItem>;
  status: OrderStatus;
  priority?: Priority | undefined;
  total: Money;
  delivery: OrderPropertiesDelivery;
  giftWrap?: boolean | undefined;
  notes?: (string | null) | undefined;
  placedAt: string;
};
