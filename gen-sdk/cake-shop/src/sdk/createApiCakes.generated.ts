import { type Cake, cake } from "@/types/cake.generated.ts";
import { api } from "@/sdk/api.generated.ts";
import {
  jsonBody,
  type ApiRequest,
  type ApiClient,
  readJson,
  buildRequest,
  sendRequest,
} from "@/sdk/lib/request.ts";

export type CreateApiCakesRequestArgs = { body: Cake };

export const createApiCakesRequest = (args: CreateApiCakesRequestArgs): ApiRequest => ({
  method: "POST",
  path: `/cakes`,
  security: [[api.auth.OAuth]],
  body: jsonBody(args.body),
});

export const createApiCakes = async (client: ApiClient, args: CreateApiCakesRequestArgs) => {
  const response = await sendRequest(buildRequest(client, createApiCakesRequest(args)));

  return cake.parse(await readJson(response));
};
