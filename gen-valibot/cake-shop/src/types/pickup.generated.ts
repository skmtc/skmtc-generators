import * as v from "valibot";

export const pickup = v.object({ pickupAt: v.pipe(v.string(), v.isoTimestamp()) });
