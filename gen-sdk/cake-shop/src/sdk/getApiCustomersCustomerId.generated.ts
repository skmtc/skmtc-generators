import {
  segment,
  type ApiRequest,
  type ApiClient,
  readJson,
  buildRequest,
  sendRequest,
} from "@/sdk/lib/request.ts";
import { api } from "@/sdk/api.generated.ts";
import { customer } from "@/types/customer.generated.ts";

export type GetApiCustomersCustomerIdRequestArgs = { path: { customerId: string } };

export const getApiCustomersCustomerIdRequest = (
  args: GetApiCustomersCustomerIdRequestArgs,
): ApiRequest => ({
  method: "GET",
  path: `/customers/${segment("customerId", args.path.customerId)}`,
  security: [[api.auth.Bearer]],
});

export const getApiCustomersCustomerId = async (
  client: ApiClient,
  args: GetApiCustomersCustomerIdRequestArgs,
) => {
  const response = await sendRequest(buildRequest(client, getApiCustomersCustomerIdRequest(args)));

  return customer.parse(await readJson(response));
};
