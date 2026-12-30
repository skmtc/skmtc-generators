import type { Customer } from "@/types/customer.generated.ts";
import type { OrderItem } from "@/types/orderItem.generated.ts";
import type { OrderStatus } from "@/types/orderStatus.generated.ts";
import type { Priority } from "@/types/priority.generated.ts";
import type { Money } from "@/types/money.generated.ts";
import type { OrderPropertiesDelivery } from "@/types/orderPropertiesDelivery.generated.ts";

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
