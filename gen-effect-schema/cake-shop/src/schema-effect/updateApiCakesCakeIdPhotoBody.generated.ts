import { Schema } from "effect";

export const UpdateApiCakesCakeIdPhotoBody = Schema.Struct({
  file: Schema.String,
  caption: Schema.optional(Schema.String.check(Schema.isMaxLength(140))),
});
