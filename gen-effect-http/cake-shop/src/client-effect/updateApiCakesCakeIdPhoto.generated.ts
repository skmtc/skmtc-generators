import { Schema, Effect } from "effect";
import { UpdateApiCakesCakeIdPhotoResponse } from "@/schema-effect/updateApiCakesCakeIdPhotoResponse.generated.ts";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

export const UpdateApiCakesCakeIdPhotoParams = Schema.Struct({
  cakeId: Schema.String.check(Schema.isGUID()),
});

export const updateApiCakesCakeIdPhoto = (params: typeof UpdateApiCakesCakeIdPhotoParams.Type) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = HttpClientRequest.put(`/cakes/${params.cakeId}/photo`);
    const response = yield* client.execute(request);
    return yield* HttpClientResponse.schemaBodyJson(UpdateApiCakesCakeIdPhotoResponse)(response);
  });
