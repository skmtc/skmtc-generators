import { z } from "zod";

export type Inscription = { kind: "inscription"; text: string };

export const inscription = z.object({ kind: z.literal("inscription"), text: z.string().max(40) });
