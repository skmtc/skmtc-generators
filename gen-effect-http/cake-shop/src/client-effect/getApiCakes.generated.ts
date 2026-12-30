import { Flavor } from "@/schema-effect/flavor.generated.ts";
import { Schema, Effect } from "effect";
import { CakePage } from "@/schema-effect/cakePage.generated.ts";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

export const GetApiCakesParams = Schema.Struct({
  flavor: Schema.optional(Flavor),
  vegan: Schema.optional(Schema.Boolean),
  tags: Schema.optional(Schema.mutable(Schema.Array(Schema.String))),
  limit: Schema.optional(
    Schema.Int.check(Schema.isGreaterThanOrEqualTo(1), Schema.isLessThanOrEqualTo(100)),
  ),
  cursor: Schema.optional(Schema.String),
  "X-Request-Id": Schema.optional(Schema.String.check(Schema.isGUID())),
});

export const getApiCakes = (params: typeof GetApiCakesParams.Type) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = HttpClientRequest.get(`/cakes`).pipe(
      HttpClientRequest.setUrlParams({
        flavor: params.flavor,
        vegan: params.vegan,
        tags: params.tags,
        limit: params.limit,
        cursor: params.cursor,
      }),
      HttpClientRequest.setHeaders({
        "X-Request-Id":
          params["X-Request-Id"] === undefined ? undefined : String(params["X-Request-Id"]),
      }),
    );
    const response = yield* client.execute(request);
    return yield* HttpClientResponse.schemaBodyJson(CakePage)(response);
  });
