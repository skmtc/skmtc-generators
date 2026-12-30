import * as v from "valibot";

export const inscription = v.object({
  kind: v.literal("inscription"),
  text: v.pipe(v.string(), v.maxLength(40)),
});
