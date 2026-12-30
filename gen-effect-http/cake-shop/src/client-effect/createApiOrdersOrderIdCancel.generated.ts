import { Schema, Effect } from "effect";
import { Order } from "@/schema-effect/order.generated.ts";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

export const CreateApiOrdersOrderIdCancelParams = Schema.Struct({
  orderId: Schema.String.check(Schema.isGUID()),
});

export const createApiOrdersOrderIdCancel = (
  params: typeof CreateApiOrdersOrderIdCancelParams.Type,
) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = HttpClientRequest.post(`/orders/${params.orderId}/cancel`);
    const response = yield* client.execute(request);
    return yield* HttpClientResponse.schemaBodyJson(Order)(response);
  });
