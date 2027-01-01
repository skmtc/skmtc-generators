import {
  segment,
  type ApiRequest,
  type ApiClient,
  readNothing,
  buildRequest,
  sendRequest,
} from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";

export type GetApiCakesCakeIdPhotoRequestArgs = { path: { cakeId: string } };

export const getApiCakesCakeIdPhotoRequest = (
  args: GetApiCakesCakeIdPhotoRequestArgs,
): ApiRequest => ({
  method: "GET",
  path: `/cakes/${segment("cakeId", args.path.cakeId)}/photo`,
  security: [[api.auth.ApiKey]],
});

export const getApiCakesCakeIdPhoto = async (
  client: ApiClient,
  args: GetApiCakesCakeIdPhotoRequestArgs,
) => {
  const response = await sendRequest(buildRequest(client, getApiCakesCakeIdPhotoRequest(args)));

  await readNothing(response);
};
