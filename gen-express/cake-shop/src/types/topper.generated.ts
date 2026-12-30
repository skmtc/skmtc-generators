import * as v from "valibot";

export const topper = v.object({ kind: v.literal("topper"), figure: v.string() });
