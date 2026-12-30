import { Schema, Effect } from "effect";
import { Cake } from "@/schema-effect/cake.generated.ts";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

export const CreateApiCakesParams = Schema.Struct({});

export const createApiCakes = (body: typeof Cake.Type) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = yield* HttpClientRequest.post("/cakes").pipe(
      HttpClientRequest.schemaBodyJson(Cake)(body),
    );
    const response = yield* client.execute(request);
    return yield* HttpClientResponse.schemaBodyJson(Cake)(response);
  });
