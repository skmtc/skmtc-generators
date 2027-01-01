import { type Cake, cake } from "@/types/cake.generated.ts";
import {
  segment,
  jsonBody,
  type ApiRequest,
  type ApiClient,
  readJson,
  buildRequest,
  sendRequest,
} from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";

export type UpdateApiCakesCakeIdRequestArgs = { path: { cakeId: string }; body: Cake };

export const updateApiCakesCakeIdRequest = (args: UpdateApiCakesCakeIdRequestArgs): ApiRequest => ({
  method: "PUT",
  path: `/cakes/${segment("cakeId", args.path.cakeId)}`,
  security: [[api.auth.OAuth]],
  body: jsonBody(args.body),
});

export const updateApiCakesCakeId = async (
  client: ApiClient,
  args: UpdateApiCakesCakeIdRequestArgs,
) => {
  const response = await sendRequest(buildRequest(client, updateApiCakesCakeIdRequest(args)));

  return cake.parse(await readJson(response));
};
