import { Schema, Effect } from "effect";
import { PatchApiCakesCakeIdBody } from "@/schema-effect/patchApiCakesCakeIdBody.generated.ts";
import { Cake } from "@/schema-effect/cake.generated.ts";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

export const PatchApiCakesCakeIdParams = Schema.Struct({
  cakeId: Schema.String.check(Schema.isGUID()),
});

export const patchApiCakesCakeId = (
  params: typeof PatchApiCakesCakeIdParams.Type,
  body: typeof PatchApiCakesCakeIdBody.Type,
) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = yield* HttpClientRequest.patch(`/cakes/${params.cakeId}`).pipe(
      HttpClientRequest.schemaBodyJson(PatchApiCakesCakeIdBody)(body),
    );
    const response = yield* client.execute(request);
    return yield* HttpClientResponse.schemaBodyJson(Cake)(response);
  });
