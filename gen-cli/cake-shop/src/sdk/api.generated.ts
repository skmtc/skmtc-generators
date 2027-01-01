import type { Api } from "@/sdk/lib/request.ts";

export const api = {
  baseUrl: "https://eu.cakeshop.example/v1",
  envPrefix: "CAKE_SHOP",
  auth: {
    ApiKey: {
      type: "apiKey",
      in: "header",
      name: "X-Api-Key",
      env: "CAKE_SHOP_API_KEY",
    },
    Bearer: {
      type: "bearer",
      env: "CAKE_SHOP_TOKEN",
    },
    OAuth: {
      type: "bearer",
      env: "CAKE_SHOP_TOKEN",
    },
    OpenId: {
      type: "bearer",
      env: "CAKE_SHOP_TOKEN",
    },
  },
} satisfies Api;
