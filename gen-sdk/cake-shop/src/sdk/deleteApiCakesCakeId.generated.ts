import {
  segment,
  type ApiRequest,
  type ApiClient,
  readNothing,
  buildRequest,
  sendRequest,
} from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";

export type DeleteApiCakesCakeIdRequestArgs = { path: { cakeId: string } };

export const deleteApiCakesCakeIdRequest = (args: DeleteApiCakesCakeIdRequestArgs): ApiRequest => ({
  method: "DELETE",
  path: `/cakes/${segment("cakeId", args.path.cakeId)}`,
  security: [[api.auth.OAuth]],
});

export const deleteApiCakesCakeId = async (
  client: ApiClient,
  args: DeleteApiCakesCakeIdRequestArgs,
) => {
  const response = await sendRequest(buildRequest(client, deleteApiCakesCakeIdRequest(args)));

  await readNothing(response);
};
