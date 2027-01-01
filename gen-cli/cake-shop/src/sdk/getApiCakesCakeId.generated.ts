import { segment, type ApiRequest } from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";

export type GetApiCakesCakeIdRequestArgs = { path: { cakeId: string } };

export const getApiCakesCakeIdRequest = (args: GetApiCakesCakeIdRequestArgs): ApiRequest => ({
  method: "GET",
  path: `/cakes/${segment("cakeId", args.path.cakeId)}`,
  security: [[api.auth.ApiKey]],
});
