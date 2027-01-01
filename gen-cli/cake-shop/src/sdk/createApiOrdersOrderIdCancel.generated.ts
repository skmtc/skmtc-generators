import type { CreateApiOrdersOrderIdCancelBody } from "@/types/createApiOrdersOrderIdCancelBody.generated.ts";
import { segment, formBody, type ApiRequest } from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";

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
