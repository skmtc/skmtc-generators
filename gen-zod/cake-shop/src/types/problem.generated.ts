import { z } from "zod";
import { problemPropertiesErrorsItems } from "@/types/problemPropertiesErrorsItems.generated.ts";

export const problem = z.object({
  type: z.url().optional(),
  title: z.string(),
  status: z.number().int().gte(400).lte(599),
  detail: z.string().optional(),
  errors: z.array(problemPropertiesErrorsItems).optional(),
});
