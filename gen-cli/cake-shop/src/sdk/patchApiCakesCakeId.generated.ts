import type { PatchApiCakesCakeIdBody } from "@/types/patchApiCakesCakeIdBody.generated.ts";
import { segment, jsonBody, type ApiRequest } from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";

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
