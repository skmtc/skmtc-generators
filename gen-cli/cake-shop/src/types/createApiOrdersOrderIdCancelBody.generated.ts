import {
  type CreateApiOrdersOrderIdCancelBodyPropertiesReason,
  createApiOrdersOrderIdCancelBodyPropertiesReason,
} from "@/types/createApiOrdersOrderIdCancelBodyPropertiesReason.generated.ts";
import { z } from "zod";

export type CreateApiOrdersOrderIdCancelBody = {
  reason: CreateApiOrdersOrderIdCancelBodyPropertiesReason;
  comment?: string | undefined;
};

export const createApiOrdersOrderIdCancelBody = z.object({
  reason: createApiOrdersOrderIdCancelBodyPropertiesReason,
  comment: z.string().optional(),
});
