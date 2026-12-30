import { Schema } from "effect";

export const Inscription = Schema.Struct({
  kind: Schema.Literal("inscription"),
  text: Schema.String.check(Schema.isMaxLength(40)),
});
