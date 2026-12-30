import { type Money, money } from "@/types/money.generated.ts";
import { z } from "zod";

export type PatchApiCakesCakeIdBody = {
  name?: string | undefined;
  price?: Money | undefined;
  vegan?: boolean | undefined;
};

export const patchApiCakesCakeIdBody = z.object({
  name: z.string().min(1).max(80).optional(),
  price: money.optional(),
  vegan: z.boolean().optional(),
});
