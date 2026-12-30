import { z } from "zod";
import { orderStatus } from "@/types/orderStatus.generated.ts";

export const webhooksOrderStatusChangedPostRequestBodyContentApplicationJsontdwii0Schema = z.object(
  { orderId: z.guid(), status: orderStatus },
);
