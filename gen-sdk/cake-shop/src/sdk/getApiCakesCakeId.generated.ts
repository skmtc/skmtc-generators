import {
  segment,
  type ApiRequest,
  type ApiClient,
  readJson,
  buildRequest,
  sendRequest,
} from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";
import { cake } from "@/types/cake.generated.ts";

export type GetApiCakesCakeIdRequestArgs = { path: { cakeId: string } };

export const getApiCakesCakeIdRequest = (args: GetApiCakesCakeIdRequestArgs): ApiRequest => ({
  method: "GET",
  path: `/cakes/${segment("cakeId", args.path.cakeId)}`,
  security: [[api.auth.ApiKey]],
});

export const getApiCakesCakeId = async (client: ApiClient, args: GetApiCakesCakeIdRequestArgs) => {
  const response = await sendRequest(buildRequest(client, getApiCakesCakeIdRequest(args)));

  return cake.parse(await readJson(response));
};
