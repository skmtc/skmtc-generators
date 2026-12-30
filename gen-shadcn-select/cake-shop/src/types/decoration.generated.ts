import { topper } from "@/types/topper.generated.ts";
import { inscription } from "@/types/inscription.generated.ts";
import { z } from "zod";

export const decoration = z.discriminatedUnion("kind", [topper, inscription]);
