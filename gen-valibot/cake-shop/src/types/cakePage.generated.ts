import * as v from "valibot";
import { cake } from "@/types/cake.generated.ts";

export const cakePage = v.object({
  items: v.array(cake),
  nextCursor: v.optional(v.nullable(v.string())),
});
