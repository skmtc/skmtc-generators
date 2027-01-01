import type { PatchApiCakesCakeIdBody } from "@/types/patchApiCakesCakeIdBody.generated.ts";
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
import { cake } from "@/types/cake.generated.ts";

export type PatchApiCakesCakeIdRequestArgs = {
  path: { cakeId: string };
  body: PatchApiCakesCakeIdBody;
};

export const patchApiCakesCakeIdRequest = (args: PatchApiCakesCakeIdRequestArgs): ApiRequest => ({
  method: "PATCH",
  path: `/cakes/${segment("cakeId", args.path.cakeId)}`,
  security: [[api.auth.OAuth]],
  body: jsonBody(args.body),
});

export const patchApiCakesCakeId = async (
  client: ApiClient,
  args: PatchApiCakesCakeIdRequestArgs,
) => {
  const response = await sendRequest(buildRequest(client, patchApiCakesCakeIdRequest(args)));

  return cake.parse(await readJson(response));
};
