import { Option, Argument, Command } from "commander";
import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { printSchema } from "@/cli/lib/schema.ts";
import { createApiOrdersOrderIdCancelRequest } from "@/sdk/createApiOrdersOrderIdCancel.generated.ts";
import { z } from "zod";
import { checkArgs } from "@/cli/lib/values.ts";
import { askEnum, bodyOption, requiredField, askedField, readBody } from "@/cli/lib/body.ts";
import { createApiOrdersOrderIdCancelBody } from "@/types/createApiOrdersOrderIdCancelBody.generated.ts";
import { printDryRun, printResponse } from "@/cli/lib/output.ts";
import { default as process } from "node:process";
import { runAction } from "@/cli/lib/run.ts";
import { withProgress } from "@/cli/lib/progress.ts";
import { api } from "@/sdk/api.generated.ts";
import { buildRequest, sendRequest } from "@/sdk/lib/request.ts";

export const OrdersCancelCommandParams = z.object({ orderId: z.guid() });

export const ordersCancelCommand = new Command("cancel")
  .summary("Cancel an order.")
  .description("Cancels an order that the shop has not started to bake.")
  .exitOverride(exitOnCommanderError)
  .addArgument(new Argument("<order-id>", "The id of the order."))

  .addOption(
    new Option("--reason <value>", "(required in the body)").choices([
      "changed-mind",
      "too-late",
      "other",
    ]),
  )
  .addOption(new Option("--comment <value>", ""))
  .option(
    "--body <value>",
    "The whole body as JSON: inline, @file, or - for stdin. The body options are left out when it is given. Why the customer cancels.",
  )

  .option("--dry-run", "Print the request and send nothing.")

  .option("--schema", "Print the request this command sends, and exit.")
  .on("option:schema", () =>
    printSchema({
      command: "orders cancel",
      method: "POST",
      path: "/orders/{orderId}/cancel",
      positionals: [
        { name: "order-id", in: "path", wire: "orderId", required: true, kind: "string" },
      ],
      options: [
        { name: "reason", in: "body", wire: "reason", required: true, kind: "enum" },
        { name: "comment", in: "body", wire: "comment", required: false, kind: "string" },
      ],
      body: { mediaTypes: ["application/x-www-form-urlencoded"], required: true },
      confirm: null,
      availability: null,
    }),
  )

  .addHelpText("after", "Runs: POST /orders/{orderId}/cancel")
  .addHelpText("after", "Docs: cake-shop docs orders cancel")
  .addHelpText("after", "To see the request, run: cake-shop orders cancel --schema")
  .action(function () {
    return runAction(async () => {
      const options = this.opts();
      const globals = this.optsWithGlobals();
      const client = { api, baseUrl: globals.baseUrl };

      const args = checkArgs({
        schema: OrdersCancelCommandParams,
        values: { orderId: this.processedArgs[0] },
        names: { orderId: "<order-id>" },
      });
      const body = await readBody({
        source: options.body,
        fields: {
          reason: askedField(
            requiredField(bodyOption("reason", options.reason)),
            askEnum("", ["changed-mind", "too-late", "other"]),
          ),
          comment: bodyOption("comment", options.comment),
        },
        schema: createApiOrdersOrderIdCancelBody,
        dryRun: options.dryRun === true,
      });
      const request = buildRequest(
        client,
        createApiOrdersOrderIdCancelRequest({ path: { orderId: args.orderId }, body }),
      );

      if (options.dryRun === true) {
        printDryRun({ request });
      }

      const response = await withProgress("POST /orders/{orderId}/cancel", () =>
        sendRequest(request),
      );

      process.exitCode = await printResponse(response);
    });
  });
