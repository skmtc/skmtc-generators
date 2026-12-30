import * as v from "valibot";

export const updateApiCakesCakeIdPhotoResponse = v.object({ url: v.pipe(v.string(), v.url()) });
