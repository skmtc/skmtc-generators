import { Topper } from "@/schema-effect/topper.generated.ts";
import { Inscription } from "@/schema-effect/inscription.generated.ts";
import { Schema } from "effect";

export const Decoration = Schema.Union([Topper, Inscription]);
