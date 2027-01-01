import { segment, type ApiRequest } from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";

export type GetApiCustomersCustomerIdRequestArgs = { path: { customerId: string } };

export const getApiCustomersCustomerIdRequest = (
  args: GetApiCustomersCustomerIdRequestArgs,
): ApiRequest => ({
  method: "GET",
  path: `/customers/${segment("customerId", args.path.customerId)}`,
  security: [[api.auth.Bearer]],
});
