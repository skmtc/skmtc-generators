import * as v from "valibot";

export const updateApiCakesCakeIdPhotoBody = v.object({
  file: v.string(),
  caption: v.optional(v.pipe(v.string(), v.maxLength(140))),
});
