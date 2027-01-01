import { segment, type ApiRequest } from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";

export type GetApiOrdersOrderIdRequestArgs = { path: { orderId: string } };

export const getApiOrdersOrderIdRequest = (args: GetApiOrdersOrderIdRequestArgs): ApiRequest => ({
  method: "GET",
  path: `/orders/${segment("orderId", args.path.orderId)}`,
  security: [[api.auth.ApiKey]],
});
