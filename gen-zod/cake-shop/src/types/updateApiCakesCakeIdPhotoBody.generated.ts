import { z } from "zod";

export const updateApiCakesCakeIdPhotoBody = z.object({
  file: z.string(),
  caption: z.string().max(140).optional(),
});
