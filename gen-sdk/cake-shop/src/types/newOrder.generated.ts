import type { OrderItem } from "@/types/orderItem.generated.ts";
import type { NewOrderPropertiesDelivery } from "@/types/newOrderPropertiesDelivery.generated.ts";
import type { Priority } from "@/types/priority.generated.ts";

export type NewOrder = {
  customerId: string;
  items: Array<OrderItem>;
  delivery: NewOrderPropertiesDelivery;
  priority?: Priority | undefined;
  giftWrap?: boolean | undefined;
  notes?: (string | null) | undefined;
};
