import { Schema, Effect } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";

export const DeleteApiCakesCakeIdParams = Schema.Struct({
  cakeId: Schema.String.check(Schema.isGUID()),
});

export const deleteApiCakesCakeId = (params: typeof DeleteApiCakesCakeIdParams.Type) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = HttpClientRequest.delete(`/cakes/${params.cakeId}`);
    yield* client.execute(request);
  });
