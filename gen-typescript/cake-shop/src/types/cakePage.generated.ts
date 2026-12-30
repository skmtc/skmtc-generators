import type { Cake } from "@/types/cake.generated.ts";

export type CakePage = { items: Array<Cake>; nextCursor?: (string | null) | undefined };
