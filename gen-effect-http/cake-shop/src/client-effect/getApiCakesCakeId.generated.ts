import { Schema, Effect } from "effect";
import { Cake } from "@/schema-effect/cake.generated.ts";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

export const GetApiCakesCakeIdParams = Schema.Struct({
  cakeId: Schema.String.check(Schema.isGUID()),
});

export const getApiCakesCakeId = (params: typeof GetApiCakesCakeIdParams.Type) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = HttpClientRequest.get(`/cakes/${params.cakeId}`);
    const response = yield* client.execute(request);
    return yield* HttpClientResponse.schemaBodyJson(Cake)(response);
  });
