import { Schema } from "effect";
import { OrderStatus } from "@/schema-effect/orderStatus.generated.ts";

export const WebhooksOrderStatusChangedPostRequestBodyContentApplicationJsontdwii0Schema =
  Schema.Struct({ orderId: Schema.String.check(Schema.isGUID()), status: OrderStatus });
