import { Schema, Effect } from "effect";
import { GetApiCategoriesResponse } from "@/schema-effect/getApiCategoriesResponse.generated.ts";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

export const GetApiCategoriesParams = Schema.Struct({});

export const getApiCategories = () =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = HttpClientRequest.get("/categories");
    const response = yield* client.execute(request);
    return yield* HttpClientResponse.schemaBodyJson(GetApiCategoriesResponse)(response);
  });
