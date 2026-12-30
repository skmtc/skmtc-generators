import { Schema } from "effect";
import { Flavor } from "@/schema-effect/flavor.generated.ts";
import { Money } from "@/schema-effect/money.generated.ts";
import { Decoration } from "@/schema-effect/decoration.generated.ts";
import { CakePropertiesNutrition } from "@/schema-effect/cakePropertiesNutrition.generated.ts";

export const Cake = Schema.Struct({
  id: Schema.String.check(Schema.isGUID()),
  name: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(80)),
  sku: Schema.optional(Schema.String.check(Schema.isPattern(/^CK-[0-9]{4}$/u))),
  flavor: Flavor,
  price: Money,
  layers: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1), Schema.isLessThanOrEqualTo(12)),
  vegan: Schema.optional(Schema.Boolean),
  rating: Schema.optional(
    Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0), Schema.isLessThanOrEqualTo(5)),
  ),
  tags: Schema.optional(Schema.mutable(Schema.Array(Schema.String)).check(Schema.isMaxLength(10))),
  decoration: Schema.optional(Decoration),
  nutrition: Schema.optional(CakePropertiesNutrition),
  recipeNotes: Schema.optional(Schema.String),
  shape: Schema.optional(Schema.String),
  retiredAt: Schema.optional(Schema.NullOr(Schema.String)),
  createdAt: Schema.String,
});
