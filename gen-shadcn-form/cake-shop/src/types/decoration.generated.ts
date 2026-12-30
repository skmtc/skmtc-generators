import { type Topper, topper } from "@/types/topper.generated.ts";
import { type Inscription, inscription } from "@/types/inscription.generated.ts";
import { z } from "zod";

export type Decoration = Topper | Inscription;

export const decoration = z.discriminatedUnion("kind", [topper, inscription]);
