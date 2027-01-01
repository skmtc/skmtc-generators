import type { Cake } from "@/types/cake.generated.ts";
import { segment, jsonBody, type ApiRequest } from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";

export type UpdateApiCakesCakeIdRequestArgs = { path: { cakeId: string }; body: Cake };

export const updateApiCakesCakeIdRequest = (args: UpdateApiCakesCakeIdRequestArgs): ApiRequest => ({
  method: "PUT",
  path: `/cakes/${segment("cakeId", args.path.cakeId)}`,
  security: [[api.auth.OAuth]],
  body: jsonBody(args.body),
});
