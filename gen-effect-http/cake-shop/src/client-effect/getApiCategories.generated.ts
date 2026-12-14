import {Schema, Effect} from 'effect'
import {Category} from '@/schema-effect/category.generated.ts'
import {HttpClient, HttpClientRequest, HttpClientResponse} from 'effect/http'

export const GetApiCategoriesParams = Schema.Struct({});

export const GetApiCategoriesResponse = Schema.mutable(Schema.Array(Category));

export const getApiCategories = () =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = HttpClientRequest.get("/categories");
    const response = yield* client.execute(request);
    return yield* HttpClientResponse.schemaBodyJson(GetApiCategoriesResponse)(response);
  });
