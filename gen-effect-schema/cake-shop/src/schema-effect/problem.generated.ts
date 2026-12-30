import { Schema } from "effect";
import { ProblemPropertiesErrorsItems } from "@/schema-effect/problemPropertiesErrorsItems.generated.ts";

export const Problem = Schema.Struct({
  type: Schema.optional(Schema.String),
  title: Schema.String,
  status: Schema.Int.check(Schema.isGreaterThanOrEqualTo(400), Schema.isLessThanOrEqualTo(599)),
  detail: Schema.optional(Schema.String),
  errors: Schema.optional(Schema.mutable(Schema.Array(ProblemPropertiesErrorsItems))),
});
