import { Cake } from "@/schema-effect/cake.generated.ts";
import { Schema } from "effect";

export const CakePage = Schema.Struct({
  items: Schema.mutable(Schema.Array(Cake)),
  nextCursor: Schema.optional(Schema.NullOr(Schema.String)),
});
