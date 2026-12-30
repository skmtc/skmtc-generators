import { z } from "zod";

export const problemPropertiesErrorsItems = z.object({ field: z.string(), message: z.string() });
