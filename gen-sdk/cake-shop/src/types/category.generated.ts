import { z } from "zod";

export const category = z.object({
  name: z.string(),
  get children() {
    return z.array(category).optional();
  },
});
