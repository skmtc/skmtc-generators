import { Schema } from "effect";

export const ProblemPropertiesErrorsItems = Schema.Struct({
  field: Schema.String,
  message: Schema.String,
});
