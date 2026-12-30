import type { OrderStatus } from "@/types/orderStatus.generated.ts";

export type WebhooksOrderStatusChangedPostRequestBodyContentApplicationJsontdwii0Schema = {
  orderId: string;
  status: OrderStatus;
};
