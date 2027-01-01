import type { NewOrder } from "@/types/newOrder.generated.ts";
import { api } from "@/sdk/api.generated.ts";
import { jsonBody, type ApiRequest } from "@/sdk/lib/request.ts";

export type CreateApiOrdersRequestArgs = { body: NewOrder };

export const createApiOrdersRequest = (args: CreateApiOrdersRequestArgs): ApiRequest => ({
  method: "POST",
  path: `/orders`,
  security: [[api.auth.OpenId]],
  body: jsonBody(args.body),
});
