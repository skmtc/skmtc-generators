import * as v from "valibot";

export const customer = v.object({
  email: v.pipe(v.string(), v.email()),
  phone: v.optional(v.string()),
  id: v.pipe(v.string(), v.uuid()),
  name: v.string(),
  birthday: v.optional(v.pipe(v.string(), v.isoDate())),
  loyaltyPoints: v.optional(v.pipe(v.number(), v.integer())),
});
