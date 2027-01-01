import { Option, Command } from "commander";
import { parseJson, parseInteger } from "@/cli/lib/parse.ts";
import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { printSchema } from "@/cli/lib/schema.ts";
import { createApiOrdersRequest } from "@/sdk/createApiOrders.generated.ts";
import { askText, bodyOption, requiredField, askedField, readBody } from "@/cli/lib/body.ts";
import { newOrder } from "@/types/newOrder.generated.ts";
import { printDryRun, printResponse } from "@/cli/lib/output.ts";
import { default as process } from "node:process";
import { runAction } from "@/cli/lib/run.ts";
import { withProgress } from "@/cli/lib/progress.ts";
import { api } from "@/sdk/api.generated.ts";
import { buildRequest, sendRequest } from "@/sdk/lib/request.ts";

export const ordersCreateCommand = new Command("create")
  .summary("Place an order.")
  .description("Places an order for one cake or more.")
  .exitOverride(exitOnCommanderError)

  .addOption(new Option("--customer-id <value>", "(required in the body)"))
  .addOption(new Option("--items <value>", "(required in the body)").argParser(parseJson))
  .addOption(new Option("--delivery <value>", "(required in the body)").argParser(parseJson))
  .addOption(
    new Option("--priority <value>", "How soon the shop bakes an order: 1 is first.").argParser(
      parseInteger,
    ),
  )
  .addOption(new Option("--gift-wrap", "(default: false)"))
  .addOption(new Option("--notes <value>", ""))
  .option(
    "--body <value>",
    "The whole body as JSON: inline, @file, or - for stdin. The body options are left out when it is given. The order to place.",
  )

  .option("--dry-run", "Print the request and send nothing.")

  .option("--schema", "Print the request this command sends, and exit.")
  .on("option:schema", () =>
    printSchema({
      command: "orders create",
      method: "POST",
      path: "/orders",
      positionals: [],
      options: [
        { name: "customer-id", in: "body", wire: "customerId", required: true, kind: "string" },
        { name: "items", in: "body", wire: "items", required: true, kind: "json" },
        { name: "delivery", in: "body", wire: "delivery", required: true, kind: "json" },
        { name: "priority", in: "body", wire: "priority", required: false, kind: "integer" },
        { name: "gift-wrap", in: "body", wire: "giftWrap", required: false, kind: "boolean" },
        { name: "notes", in: "body", wire: "notes", required: false, kind: "string" },
      ],
      body: { mediaTypes: ["application/json"], required: true },
      confirm: null,
      availability: null,
    }),
  )

  .addHelpText("after", "Runs: POST /orders")
  .addHelpText("after", "Docs: cake-shop docs orders create")
  .addHelpText("after", "To see the request, run: cake-shop orders create --schema")
  .action(function () {
    return runAction(async () => {
      const options = this.opts();
      const globals = this.optsWithGlobals();
      const client = { api, baseUrl: globals.baseUrl };

      const body = await readBody({
        source: options.body,
        fields: {
          customerId: askedField(
            requiredField(bodyOption("customer-id", options.customerId)),
            askText(""),
          ),
          items: requiredField(bodyOption("items", options.items)),
          delivery: requiredField(bodyOption("delivery", options.delivery)),
          priority: bodyOption("priority", options.priority),
          giftWrap: bodyOption("gift-wrap", options.giftWrap),
          notes: bodyOption("notes", options.notes),
        },
        schema: newOrder,
        dryRun: options.dryRun === true,
      });
      const request = buildRequest(client, createApiOrdersRequest({ body }));

      if (options.dryRun === true) {
        printDryRun({ request });
      }

      const response = await withProgress("POST /orders", () => sendRequest(request));

      process.exitCode = await printResponse(response);
    });
  });
