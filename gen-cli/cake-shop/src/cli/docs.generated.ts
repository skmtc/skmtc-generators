import { DocsProgram } from "@/cli/lib/docs.ts";

export const docsCommand = new DocsProgram({
  bin: "cake-shop",
  api: "skmtc/cake-shop",

  envPrefix: "CAKE_SHOP",
})
  .addPage({
    command: "cakes list",
    method: "GET",
    path: "/cakes",
    page: "cakes/get",
    summary: "List the cakes.",
    hidden: false,
    load: async () => (await import("@/cli/cakes/list.generated.ts")).cakesListCommand,
  })
  .addPage({
    command: "cakes create",
    method: "POST",
    path: "/cakes",
    page: "cakes/post",
    summary: "Add a cake.",
    hidden: false,
    load: async () => (await import("@/cli/cakes/create.generated.ts")).cakesCreateCommand,
  })
  .addPage({
    command: "cakes get",
    method: "GET",
    path: "/cakes/{cakeId}",
    page: "cakes/:cakeId/get",
    summary: "Get a cake.",
    hidden: false,
    load: async () => (await import("@/cli/cakes/get.generated.ts")).cakesGetCommand,
  })
  .addPage({
    command: "cakes update",
    method: "PUT",
    path: "/cakes/{cakeId}",
    page: "cakes/:cakeId/put",
    summary: "Replace a cake.",
    hidden: false,
    load: async () => (await import("@/cli/cakes/update.generated.ts")).cakesUpdateCommand,
  })
  .addPage({
    command: "cakes edit",
    method: "PATCH",
    path: "/cakes/{cakeId}",
    page: "cakes/:cakeId/patch",
    summary: "Change a cake.",
    hidden: false,
    load: async () => (await import("@/cli/cakes/edit.generated.ts")).cakesEditCommand,
  })
  .addPage({
    command: "cakes delete",
    method: "DELETE",
    path: "/cakes/{cakeId}",
    page: "cakes/:cakeId/delete",
    summary: "Remove a cake.",
    hidden: false,
    load: async () => (await import("@/cli/cakes/delete.generated.ts")).cakesDeleteCommand,
  })
  .addPage({
    command: "cakes photo list",
    method: "GET",
    path: "/cakes/{cakeId}/photo",
    page: "cakes/:cakeId/photo/get",
    summary: "Get the photo of a cake.",
    hidden: false,
    load: async () => (await import("@/cli/cakes/photo/list.generated.ts")).cakesPhotoListCommand,
  })
  .addPage({
    command: "cakes photo update",
    method: "PUT",
    path: "/cakes/{cakeId}/photo",
    page: "cakes/:cakeId/photo/put",
    summary: "Upload the photo of a cake.",
    hidden: false,
    load: async () =>
      (await import("@/cli/cakes/photo/update.generated.ts")).cakesPhotoUpdateCommand,
  })
  .addPage({
    command: "categories list",
    method: "GET",
    path: "/categories",
    page: "categories/get",
    summary: "List the categories.",
    hidden: false,
    load: async () => (await import("@/cli/categories/list.generated.ts")).categoriesListCommand,
  })
  .addPage({
    command: "orders create",
    method: "POST",
    path: "/orders",
    page: "orders/post",
    summary: "Place an order.",
    hidden: false,
    load: async () => (await import("@/cli/orders/create.generated.ts")).ordersCreateCommand,
  })
  .addPage({
    command: "orders get",
    method: "GET",
    path: "/orders/{orderId}",
    page: "orders/:orderId/get",
    summary: "Get an order.",
    hidden: false,
    load: async () => (await import("@/cli/orders/get.generated.ts")).ordersGetCommand,
  })
  .addPage({
    command: "orders cancel",
    method: "POST",
    path: "/orders/{orderId}/cancel",
    page: "orders/:orderId/cancel/post",
    summary: "Cancel an order.",
    hidden: false,
    load: async () => (await import("@/cli/orders/cancel.generated.ts")).ordersCancelCommand,
  })
  .addPage({
    command: "customers get",
    method: "GET",
    path: "/customers/{customerId}",
    page: "customers/:customerId/get",
    summary: "Get a customer.",
    hidden: false,
    load: async () => (await import("@/cli/customers/get.generated.ts")).customersGetCommand,
  });
