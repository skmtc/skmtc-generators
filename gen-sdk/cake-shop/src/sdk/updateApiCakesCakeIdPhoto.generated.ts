import type { UpdateApiCakesCakeIdPhotoBody } from "@/types/updateApiCakesCakeIdPhotoBody.generated.ts";
import {
  segment,
  multipartBody,
  type ApiRequest,
  type ApiClient,
  readJson,
  buildRequest,
  sendRequest,
} from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";
import { updateApiCakesCakeIdPhotoResponse } from "@/types/updateApiCakesCakeIdPhotoResponse.generated.ts";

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

export const updateApiCakesCakeIdPhoto = async (
  client: ApiClient,
  args: UpdateApiCakesCakeIdPhotoRequestArgs,
) => {
  const response = await sendRequest(buildRequest(client, updateApiCakesCakeIdPhotoRequest(args)));

  return updateApiCakesCakeIdPhotoResponse.parse(await readJson(response));
};
