import type { NewOrder } from "@/types/newOrder.generated.ts";
import { api } from "@/sdk/api.generated.ts";
import {
  jsonBody,
  type ApiRequest,
  type ApiClient,
  readJson,
  buildRequest,
  sendRequest,
} from "@/sdk/lib/request.ts";
import { order } from "@/types/order.generated.ts";

export type CreateApiOrdersRequestArgs = { body: NewOrder };

export const createApiOrdersRequest = (args: CreateApiOrdersRequestArgs): ApiRequest => ({
  method: "POST",
  path: `/orders`,
  security: [[api.auth.OpenId]],
  body: jsonBody(args.body),
});

export const createApiOrders = async (client: ApiClient, args: CreateApiOrdersRequestArgs) => {
  const response = await sendRequest(buildRequest(client, createApiOrdersRequest(args)));

  return order.parse(await readJson(response));
};
