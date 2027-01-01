import type { UpdateApiCakesCakeIdPhotoBody } from "@/types/updateApiCakesCakeIdPhotoBody.generated.ts";
import { segment, multipartBody, type ApiRequest } from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";

export type UpdateApiCakesCakeIdPhotoRequestArgs = {
  path: { cakeId: string };
  body: UpdateApiCakesCakeIdPhotoBody;
};

export const updateApiCakesCakeIdPhotoRequest = (
  args: UpdateApiCakesCakeIdPhotoRequestArgs,
): ApiRequest => ({
  method: "PUT",
  path: `/cakes/${segment("cakeId", args.path.cakeId)}/photo`,
  security: [[api.auth.OAuth]],
  body: multipartBody(args.body),
});
