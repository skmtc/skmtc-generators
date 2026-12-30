import { Schema } from "effect";

export const Topper = Schema.Struct({ kind: Schema.Literal("topper"), figure: Schema.String });
