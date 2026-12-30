import { z } from "zod";

export type Category = { name: string; children?: Array<Category> | undefined };

export const category = z.object({
  name: z.string(),
  get children() {
    return z.array(category).optional();
  },
});
