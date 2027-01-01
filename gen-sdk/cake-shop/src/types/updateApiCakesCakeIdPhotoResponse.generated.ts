import { z } from "zod";

export const updateApiCakesCakeIdPhotoResponse = z.object({ url: z.url() });
