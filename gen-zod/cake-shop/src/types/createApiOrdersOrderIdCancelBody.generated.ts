import { createApiOrdersOrderIdCancelBodyPropertiesReason } from "@/types/createApiOrdersOrderIdCancelBodyPropertiesReason.generated.ts";
import { z } from "zod";

export const createApiOrdersOrderIdCancelBody = z.object({
  reason: createApiOrdersOrderIdCancelBodyPropertiesReason,
  comment: z.string().optional(),
});
