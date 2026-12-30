import * as v from "valibot";
import { topper } from "@/types/topper.generated.ts";
import { inscription } from "@/types/inscription.generated.ts";

export const decoration = v.variant("kind", [topper, inscription]);
