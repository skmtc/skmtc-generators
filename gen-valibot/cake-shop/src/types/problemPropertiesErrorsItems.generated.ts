import * as v from "valibot";

export const problemPropertiesErrorsItems = v.object({ field: v.string(), message: v.string() });
