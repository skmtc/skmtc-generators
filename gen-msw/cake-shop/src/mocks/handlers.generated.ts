import type { CakePage } from "@/types/cakePage.generated.ts";
import { http, HttpResponse } from "msw";
import type { Cake } from "@/types/cake.generated.ts";
import type { PatchApiCakesCakeIdBody } from "@/types/patchApiCakesCakeIdBody.generated.ts";
import type { UpdateApiCakesCakeIdPhotoResponse } from "@/types/updateApiCakesCakeIdPhotoResponse.generated.ts";
import type { GetApiCategoriesResponse } from "@/types/getApiCategoriesResponse.generated.ts";
import type { NewOrder } from "@/types/newOrder.generated.ts";
import type { Order } from "@/types/order.generated.ts";
import type { Customer } from "@/types/customer.generated.ts";

export const getCakesHandler = http.get<never, never, CakePage>("/cakes", () => {
  return HttpResponse.json({
    items: [
      {
        name: "Black Forest",
      },
    ],
  });
});

export const toRoutesList = () => [
  getCakesHandler,
  postCakesHandler,
  getCakesCakeIdHandler,
  putCakesCakeIdHandler,
  patchCakesCakeIdHandler,
  deleteCakesCakeIdHandler,
  getCakesCakeIdPhotoHandler,
  putCakesCakeIdPhotoHandler,
  getCategoriesHandler,
  postOrdersHandler,
  getOrdersOrderIdHandler,
  postOrdersOrderIdCancelHandler,
  getCustomersCustomerIdHandler,
];

export const postCakesHandler = http.post<never, Cake, Cake>("/cakes", () => {
  return HttpResponse.json({
    name: "Black Forest",
  });
});

export const getCakesCakeIdHandler = http.get<{ cakeId: string }, never, Cake>(
  "/cakes/:cakeId",
  () => {
    return HttpResponse.json({
      name: "Black Forest",
    });
  },
);

export const putCakesCakeIdHandler = http.put<{ cakeId: string }, Cake, Cake>(
  "/cakes/:cakeId",
  () => {
    return HttpResponse.json({
      name: "Black Forest",
    });
  },
);

export const patchCakesCakeIdHandler = http.patch<
  { cakeId: string },
  PatchApiCakesCakeIdBody,
  Cake
>("/cakes/:cakeId", () => {
  return HttpResponse.json({
    name: "Black Forest",
  });
});

export const deleteCakesCakeIdHandler = http.delete<{ cakeId: string }, never, never>(
  "/cakes/:cakeId",
  () => {
    return HttpResponse.json(undefined);
  },
);

export const getCakesCakeIdPhotoHandler = http.get<{ cakeId: string }, never, never>(
  "/cakes/:cakeId/photo",
  () => {
    return HttpResponse.json(undefined);
  },
);

export const putCakesCakeIdPhotoHandler = http.put<
  { cakeId: string },
  never,
  UpdateApiCakesCakeIdPhotoResponse
>("/cakes/:cakeId/photo", () => {
  return HttpResponse.json(undefined);
});

export const getCategoriesHandler = http.get<never, never, GetApiCategoriesResponse>(
  "/categories",
  () => {
    return HttpResponse.json(undefined);
  },
);

export const postOrdersHandler = http.post<never, NewOrder, Order>("/orders", () => {
  return HttpResponse.json(undefined);
});

export const getOrdersOrderIdHandler = http.get<{ orderId: string }, never, Order>(
  "/orders/:orderId",
  () => {
    return HttpResponse.json(undefined);
  },
);

export const postOrdersOrderIdCancelHandler = http.post<{ orderId: string }, never, Order>(
  "/orders/:orderId/cancel",
  () => {
    return HttpResponse.json(undefined);
  },
);

export const getCustomersCustomerIdHandler = http.get<{ customerId: string }, never, Customer>(
  "/customers/:customerId",
  () => {
    return HttpResponse.json(undefined);
  },
);
