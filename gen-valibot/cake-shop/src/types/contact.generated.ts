import * as v from "valibot";

export const contact = v.object({
  email: v.pipe(v.string(), v.email()),
  phone: v.optional(v.string()),
});
