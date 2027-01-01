import { z } from "zod";

export type UpdateApiCakesCakeIdPhotoBody = { file: Blob; caption?: string | undefined };

export const updateApiCakesCakeIdPhotoBody = z.object({
  file: z.file(),
  caption: z.string().max(140).optional(),
});
