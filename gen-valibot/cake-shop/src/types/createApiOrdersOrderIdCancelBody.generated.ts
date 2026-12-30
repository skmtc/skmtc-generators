import * as v from "valibot";
import { createApiOrdersOrderIdCancelBodyPropertiesReason } from "@/types/createApiOrdersOrderIdCancelBodyPropertiesReason.generated.ts";

export const createApiOrdersOrderIdCancelBody = v.object({
  reason: createApiOrdersOrderIdCancelBodyPropertiesReason,
  comment: v.optional(v.string()),
});
