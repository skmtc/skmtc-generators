import * as v from "valibot";
import { money } from "@/types/money.generated.ts";

export const patchApiCakesCakeIdBody = v.object({
  name: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(80))),
  price: v.optional(money),
  vegan: v.optional(v.boolean()),
});
