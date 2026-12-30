import { Hono } from "hono";
import type { AppEnv } from "@/routes/deps.ts";
import { getApiCakesRoute } from "@/routes/cakes/getApiCakesRoute.generated.ts";
import { createApiCakesRoute } from "@/routes/cakes/createApiCakesRoute.generated.ts";
import { getApiCakesCakeIdRoute } from "@/routes/cakes/getApiCakesCakeIdRoute.generated.ts";
import { updateApiCakesCakeIdRoute } from "@/routes/cakes/updateApiCakesCakeIdRoute.generated.ts";
import { patchApiCakesCakeIdRoute } from "@/routes/cakes/patchApiCakesCakeIdRoute.generated.ts";
import { deleteApiCakesCakeIdRoute } from "@/routes/cakes/deleteApiCakesCakeIdRoute.generated.ts";
import { getApiCakesCakeIdPhotoRoute } from "@/routes/cakes/getApiCakesCakeIdPhotoRoute.generated.ts";
import { updateApiCakesCakeIdPhotoRoute } from "@/routes/cakes/updateApiCakesCakeIdPhotoRoute.generated.ts";
import { getApiCategoriesRoute } from "@/routes/categories/getApiCategoriesRoute.generated.ts";
import { createApiOrdersRoute } from "@/routes/orders/createApiOrdersRoute.generated.ts";
import { getApiOrdersOrderIdRoute } from "@/routes/orders/getApiOrdersOrderIdRoute.generated.ts";
import { createApiOrdersOrderIdCancelRoute } from "@/routes/orders/createApiOrdersOrderIdCancelRoute.generated.ts";
import { getApiCustomersCustomerIdRoute } from "@/routes/customers/getApiCustomersCustomerIdRoute.generated.ts";

export const app = new Hono<AppEnv>()
  .route("/", getApiCakesRoute)
  .route("/", createApiCakesRoute)
  .route("/", getApiCakesCakeIdRoute)
  .route("/", updateApiCakesCakeIdRoute)
  .route("/", patchApiCakesCakeIdRoute)
  .route("/", deleteApiCakesCakeIdRoute)
  .route("/", getApiCakesCakeIdPhotoRoute)
  .route("/", updateApiCakesCakeIdPhotoRoute)
  .route("/", getApiCategoriesRoute)
  .route("/", getApiCustomersCustomerIdRoute)
  .route("/", createApiOrdersRoute)
  .route("/", getApiOrdersOrderIdRoute)
  .route("/", createApiOrdersOrderIdCancelRoute);
