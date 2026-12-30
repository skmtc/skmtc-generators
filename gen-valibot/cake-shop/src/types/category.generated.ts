import * as v from "valibot";

export type Category = { name: string; children?: Array<Category> | undefined };

export const category: v.GenericSchema<Category> = v.object({
  name: v.string(),
  children: v.optional(v.array(v.lazy(() => category))),
});
