import { Schema } from "effect";
import { Money } from "@/schema-effect/money.generated.ts";

export const PatchApiCakesCakeIdBody = Schema.Struct({
  name: Schema.optional(Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(80))),
  price: Schema.optional(Money),
  vegan: Schema.optional(Schema.Boolean),
});
