import { z } from "zod";

export type Topper = { kind: "topper"; figure: string };

export const topper = z.object({ kind: z.literal("topper"), figure: z.string() });
