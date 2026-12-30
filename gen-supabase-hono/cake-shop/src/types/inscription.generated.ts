import { z } from "zod";

export const inscription = z.object({ kind: z.literal("inscription"), text: z.string().max(40) });
