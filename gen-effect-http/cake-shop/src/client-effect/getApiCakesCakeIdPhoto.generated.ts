import { Schema, Effect } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";

export const GetApiCakesCakeIdPhotoParams = Schema.Struct({
  cakeId: Schema.String.check(Schema.isGUID()),
});

export const getApiCakesCakeIdPhoto = (params: typeof GetApiCakesCakeIdPhotoParams.Type) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = HttpClientRequest.get(`/cakes/${params.cakeId}/photo`);
    yield* client.execute(request);
  });
