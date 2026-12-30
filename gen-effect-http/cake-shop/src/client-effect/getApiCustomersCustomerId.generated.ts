import { Schema, Effect } from "effect";
import { Customer } from "@/schema-effect/customer.generated.ts";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

export const GetApiCustomersCustomerIdParams = Schema.Struct({
  customerId: Schema.String.check(Schema.isGUID()),
});

export const getApiCustomersCustomerId = (params: typeof GetApiCustomersCustomerIdParams.Type) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = HttpClientRequest.get(`/customers/${params.customerId}`);
    const response = yield* client.execute(request);
    return yield* HttpClientResponse.schemaBodyJson(Customer)(response);
  });
