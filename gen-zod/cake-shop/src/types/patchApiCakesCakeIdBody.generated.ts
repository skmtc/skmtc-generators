import { z } from "zod";
import { money } from "@/types/money.generated.ts";

export const patchApiCakesCakeIdBody = z.object({
  name: z.string().min(1).max(80).optional(),
  price: money.optional(),
  vegan: z.boolean().optional(),
});
