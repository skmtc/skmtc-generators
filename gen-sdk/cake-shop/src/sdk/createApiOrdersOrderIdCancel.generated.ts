import type { CreateApiOrdersOrderIdCancelBody } from "@/types/createApiOrdersOrderIdCancelBody.generated.ts";
import {
  segment,
  formBody,
  type ApiRequest,
  type ApiClient,
  readJson,
  buildRequest,
  sendRequest,
} from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";
import { order } from "@/types/order.generated.ts";

export type CreateApiOrdersOrderIdCancelRequestArgs = {
  path: { orderId: string };
  body: CreateApiOrdersOrderIdCancelBody;
};

export const createApiOrdersOrderIdCancelRequest = (
  args: CreateApiOrdersOrderIdCancelRequestArgs,
): ApiRequest => ({
  method: "POST",
  path: `/orders/${segment("orderId", args.path.orderId)}/cancel`,
  security: [[api.auth.ApiKey]],
  body: formBody(args.body),
});

export const createApiOrdersOrderIdCancel = async (
  client: ApiClient,
  args: CreateApiOrdersOrderIdCancelRequestArgs,
) => {
  const response = await sendRequest(
    buildRequest(client, createApiOrdersOrderIdCancelRequest(args)),
  );

  return order.parse(await readJson(response));
};
