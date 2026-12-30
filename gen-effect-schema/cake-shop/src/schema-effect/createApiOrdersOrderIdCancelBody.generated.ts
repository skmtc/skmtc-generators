import { CreateApiOrdersOrderIdCancelBodyPropertiesReason } from "@/schema-effect/createApiOrdersOrderIdCancelBodyPropertiesReason.generated.ts";
import { Schema } from "effect";

export const CreateApiOrdersOrderIdCancelBody = Schema.Struct({
  reason: CreateApiOrdersOrderIdCancelBodyPropertiesReason,
  comment: Schema.optional(Schema.String),
});
