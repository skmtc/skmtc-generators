import { segment, type ApiRequest } from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";

export type DeleteApiCakesCakeIdRequestArgs = { path: { cakeId: string } };

export const deleteApiCakesCakeIdRequest = (args: DeleteApiCakesCakeIdRequestArgs): ApiRequest => ({
  method: "DELETE",
  path: `/cakes/${segment("cakeId", args.path.cakeId)}`,
  security: [[api.auth.OAuth]],
});
