import { segment, type ApiRequest } from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";

export type GetApiCakesCakeIdPhotoRequestArgs = { path: { cakeId: string } };

export const getApiCakesCakeIdPhotoRequest = (
  args: GetApiCakesCakeIdPhotoRequestArgs,
): ApiRequest => ({
  method: "GET",
  path: `/cakes/${segment("cakeId", args.path.cakeId)}/photo`,
  security: [[api.auth.ApiKey]],
});
