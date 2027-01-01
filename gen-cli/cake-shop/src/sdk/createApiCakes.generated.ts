import type { Cake } from "@/types/cake.generated.ts";
import { api } from "@/sdk/api.generated.ts";
import { jsonBody, type ApiRequest } from "@/sdk/lib/request.ts";

export type CreateApiCakesRequestArgs = { body: Cake };

export const createApiCakesRequest = (args: CreateApiCakesRequestArgs): ApiRequest => ({
  method: "POST",
  path: `/cakes`,
  security: [[api.auth.OAuth]],
  body: jsonBody(args.body),
});
