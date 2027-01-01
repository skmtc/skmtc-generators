import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { LazyProgram } from "@/cli/lib/lazy.ts";

export const cli = new LazyProgram("cake-shop")
  .version("1.0.0")
  .description(
    "The API of a cake shop: its cakes, its orders and its customers. It is the example document of Skmtc, and it uses each part of OpenAPI that Skmtc supports.",
  )
  .addHelpText(
    "after",
    "To see the request a command sends, without sending it, run the command with --schema.",
  )
  .addHelpText("after", "To read the docs of a command, run: cake-shop docs <command>")
  .configureHelp({ sortSubcommands: true })
  .exitOverride(exitOnCommanderError)
  .option(
    "--base-url <value>",
    "The API's base URL (else CAKE_SHOP_BASE_URL, else the document's first server)",
  )

  .addLazyChild({
    name: "docs",
    summary: "Read the docs of the API",
    hidden: false,
    load: async () => (await import("@/cli/docs.generated.ts")).docsCommand,
  })
  .addLazyChild({
    name: "cakes",
    summary: "",
    hidden: false,
    load: async () => (await import("@/cli/cakes/index.generated.ts")).cakesGroup,
  })
  .addLazyChild({
    name: "categories",
    summary: "",
    hidden: false,
    load: async () => (await import("@/cli/categories/index.generated.ts")).categoriesGroup,
  })
  .addLazyChild({
    name: "orders",
    summary: "",
    hidden: false,
    load: async () => (await import("@/cli/orders/index.generated.ts")).ordersGroup,
  })
  .addLazyChild({
    name: "customers",
    summary: "",
    hidden: false,
    load: async () => (await import("@/cli/customers/index.generated.ts")).customersGroup,
  });
