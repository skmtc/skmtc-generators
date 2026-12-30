import { Schema, Effect } from "effect";
import { Order } from "@/schema-effect/order.generated.ts";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

export const GetApiOrdersOrderIdParams = Schema.Struct({
  orderId: Schema.String.check(Schema.isGUID()),
});

export const getApiOrdersOrderId = (params: typeof GetApiOrdersOrderIdParams.Type) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = HttpClientRequest.get(`/orders/${params.orderId}`);
    const response = yield* client.execute(request);
    return yield* HttpClientResponse.schemaBodyJson(Order)(response);
  });
