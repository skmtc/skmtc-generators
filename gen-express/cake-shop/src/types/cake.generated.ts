import * as v from "valibot";
import { flavor } from "@/types/flavor.generated.ts";
import { money } from "@/types/money.generated.ts";
import { decoration } from "@/types/decoration.generated.ts";
import { cakePropertiesNutrition } from "@/types/cakePropertiesNutrition.generated.ts";

export const cake = v.object({
  id: v.pipe(v.string(), v.uuid()),
  name: v.pipe(v.string(), v.minLength(1), v.maxLength(80)),
  sku: v.optional(v.pipe(v.string(), v.regex(/^CK-[0-9]{4}$/u))),
  flavor: flavor,
  price: money,
  layers: v.pipe(v.number(), v.integer()),
  vegan: v.optional(v.boolean()),
  rating: v.optional(v.number()),
  tags: v.optional(v.array(v.string())),
  decoration: v.optional(decoration),
  nutrition: v.optional(cakePropertiesNutrition),
  recipeNotes: v.optional(v.string()),
  shape: v.optional(v.string()),
  retiredAt: v.optional(v.nullable(v.pipe(v.string(), v.isoTimestamp()))),
  createdAt: v.pipe(v.string(), v.isoTimestamp()),
});
