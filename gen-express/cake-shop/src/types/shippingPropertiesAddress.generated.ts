import * as v from "valibot";

export const shippingPropertiesAddress = v.object({
  line1: v.string(),
  line2: v.optional(v.string()),
  city: v.string(),
  postcode: v.string(),
  country: v.pipe(v.string(), v.minLength(2), v.maxLength(2)),
});
