import { topper, type Topper } from "@/types/topper.generated.ts";
import { inscription, type Inscription } from "@/types/inscription.generated.ts";
import { z } from "zod";

export const decoration = z.discriminatedUnion("kind", [topper, inscription]);

export type Decoration = Topper | Inscription;
