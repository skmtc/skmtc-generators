import { Schema } from "effect";

export const Contact = Schema.Struct({
  email: Schema.String,
  phone: Schema.optional(Schema.String),
});
