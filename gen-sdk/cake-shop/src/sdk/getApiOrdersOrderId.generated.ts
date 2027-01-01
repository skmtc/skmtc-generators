import {
  segment,
  type ApiRequest,
  type ApiClient,
  readJson,
  buildRequest,
  sendRequest,
} from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";
import { order } from "@/types/order.generated.ts";

export type GetApiOrdersOrderIdRequestArgs = { path: { orderId: string } };

export const getApiOrdersOrderIdRequest = (args: GetApiOrdersOrderIdRequestArgs): ApiRequest => ({
  method: "GET",
  path: `/orders/${segment("orderId", args.path.orderId)}`,
  security: [[api.auth.ApiKey]],
});

export const getApiOrdersOrderId = async (
  client: ApiClient,
  args: GetApiOrdersOrderIdRequestArgs,
) => {
  const response = await sendRequest(buildRequest(client, getApiOrdersOrderIdRequest(args)));

  return order.parse(await readJson(response));
};
