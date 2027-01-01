import { cake } from "@/types/cake.generated.ts";
import { z } from "zod";

export const cakePage = z.object({
  items: z.array(cake),
  nextCursor: z.string().nullable().optional(),
});
