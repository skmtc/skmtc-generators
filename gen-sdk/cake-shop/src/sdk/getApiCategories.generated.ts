import {
  type ApiRequest,
  type ApiClient,
  readJson,
  buildRequest,
  sendRequest,
} from "@/sdk/lib/request.ts";
import { getApiCategoriesResponse } from "@/types/getApiCategoriesResponse.generated.ts";

export const getApiCategoriesRequest = (): ApiRequest => ({
  method: "GET",
  path: `/categories`,
  security: [],
});

export const getApiCategories = async (client: ApiClient) => {
  const response = await sendRequest(buildRequest(client, getApiCategoriesRequest()));

  return getApiCategoriesResponse.parse(await readJson(response));
};
