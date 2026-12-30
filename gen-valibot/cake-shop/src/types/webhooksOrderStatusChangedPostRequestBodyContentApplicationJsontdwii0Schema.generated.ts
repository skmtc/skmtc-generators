import * as v from "valibot";
import { orderStatus } from "@/types/orderStatus.generated.ts";

export const webhooksOrderStatusChangedPostRequestBodyContentApplicationJsontdwii0Schema = v.object(
  { orderId: v.pipe(v.string(), v.uuid()), status: orderStatus },
);
