import * as v from "valibot";
import { problemPropertiesErrorsItems } from "@/types/problemPropertiesErrorsItems.generated.ts";

export const problem = v.object({
  type: v.optional(v.pipe(v.string(), v.url())),
  title: v.string(),
  status: v.pipe(v.number(), v.integer()),
  detail: v.optional(v.string()),
  errors: v.optional(v.array(problemPropertiesErrorsItems)),
});
