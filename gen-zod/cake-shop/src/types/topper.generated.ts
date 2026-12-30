import { z } from "zod";

export const topper = z.object({ kind: z.literal("topper"), figure: z.string() });
