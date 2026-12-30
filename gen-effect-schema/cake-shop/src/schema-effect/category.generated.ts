import { Schema } from "effect";
import type { Category as Category$Type } from "@/types/category.generated.ts";

export const Category = Schema.Struct({
  name: Schema.String,
  children: Schema.optional(
    Schema.mutable(Schema.Array(Schema.suspend((): Schema.Codec<Category$Type> => Category))),
  ),
});
