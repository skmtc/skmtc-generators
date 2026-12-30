import { Schema, Effect } from "effect";
import { Cake } from "@/schema-effect/cake.generated.ts";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

export const UpdateApiCakesCakeIdParams = Schema.Struct({
  cakeId: Schema.String.check(Schema.isGUID()),
});

export const updateApiCakesCakeId = (
  params: typeof UpdateApiCakesCakeIdParams.Type,
  body: typeof Cake.Type,
) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = yield* HttpClientRequest.put(`/cakes/${params.cakeId}`).pipe(
      HttpClientRequest.schemaBodyJson(Cake)(body),
    );
    const response = yield* client.execute(request);
    return yield* HttpClientResponse.schemaBodyJson(Cake)(response);
  });
