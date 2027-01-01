import type { ApiRequest } from "@/sdk/lib/request.ts";

export const getApiCategoriesRequest = (): ApiRequest => ({
  method: "GET",
  path: `/categories`,
  security: [],
});
