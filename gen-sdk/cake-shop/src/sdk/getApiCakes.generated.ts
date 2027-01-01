import type { Flavor } from "@/types/flavor.generated.ts";
import {
  exploded,
  joined,
  header,
  type ApiRequest,
  type ApiClient,
  readJson,
  buildRequest,
  sendRequest,
} from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";
import { cakePage } from "@/types/cakePage.generated.ts";

export type GetApiCakesRequestArgs = {
  query: {
    flavor?: Flavor | undefined;
    vegan?: boolean | undefined;
    tags?: Array<string> | undefined;
    limit?: number | undefined;
    cursor?: string | undefined;
  };
  headers: { "X-Request-Id"?: string | undefined };
};

export const getApiCakesRequest = (args: GetApiCakesRequestArgs): ApiRequest => ({
  method: "GET",
  path: `/cakes`,
  query: [
    exploded("flavor", args.query.flavor),
    exploded("vegan", args.query.vegan),
    joined("tags", args.query.tags),
    exploded("limit", args.query.limit),
    exploded("cursor", args.query.cursor),
  ],
  headers: [header("X-Request-Id", args.headers["X-Request-Id"])],
  security: [[api.auth.ApiKey]],
});

export const getApiCakes = async (client: ApiClient, args: GetApiCakesRequestArgs) => {
  const response = await sendRequest(buildRequest(client, getApiCakesRequest(args)));

  return cakePage.parse(await readJson(response));
};
