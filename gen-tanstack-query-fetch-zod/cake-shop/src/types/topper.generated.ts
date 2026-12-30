import { z } from "zod";

export const topper = z.object({ kind: z.literal("topper"), figure: z.string() });

export type Topper = { kind: "topper"; figure: string };
