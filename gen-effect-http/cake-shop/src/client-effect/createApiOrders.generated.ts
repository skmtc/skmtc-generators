import { Schema, Effect } from "effect";
import { NewOrder } from "@/schema-effect/newOrder.generated.ts";
import { Order } from "@/schema-effect/order.generated.ts";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

export const CreateApiOrdersParams = Schema.Struct({ session: Schema.optional(Schema.String) });

export const createApiOrders = (body: typeof NewOrder.Type) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = yield* HttpClientRequest.post("/orders").pipe(
      HttpClientRequest.schemaBodyJson(NewOrder)(body),
    );
    const response = yield* client.execute(request);
    return yield* HttpClientResponse.schemaBodyJson(Order)(response);
  });
