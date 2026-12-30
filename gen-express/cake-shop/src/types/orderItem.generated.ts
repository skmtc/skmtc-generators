import * as v from "valibot";

export const orderItem = v.object({
  cakeId: v.pipe(v.string(), v.uuid()),
  quantity: v.pipe(v.number(), v.integer()),
  message: v.optional(v.string()),
});
