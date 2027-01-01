import { Argument, Command } from "commander";
import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { printSchema } from "@/cli/lib/schema.ts";
import { getApiOrdersOrderIdRequest } from "@/sdk/getApiOrdersOrderId.generated.ts";
import { z } from "zod";
import { checkArgs } from "@/cli/lib/values.ts";
import { printDryRun, printResponse } from "@/cli/lib/output.ts";
import { default as process } from "node:process";
import { runAction } from "@/cli/lib/run.ts";
import { withProgress } from "@/cli/lib/progress.ts";
import { api } from "@/sdk/api.generated.ts";
import { buildRequest, sendRequest } from "@/sdk/lib/request.ts";

export const OrdersGetCommandParams = z.object({ orderId: z.guid() });

export const ordersGetCommand = new Command("get")
  .summary("Get an order.")
  .description("Gets one order.")
  .exitOverride(exitOnCommanderError)
  .addArgument(new Argument("<order-id>", "The id of the order."))

  .option("--dry-run", "Print the request and send nothing.")

  .option("--schema", "Print the request this command sends, and exit.")
  .on("option:schema", () =>
    printSchema({
      command: "orders get",
      method: "GET",
      path: "/orders/{orderId}",
      positionals: [
        { name: "order-id", in: "path", wire: "orderId", required: true, kind: "string" },
      ],
      options: [],
      body: null,
      confirm: null,
      availability: null,
    }),
  )

  .addHelpText("after", "Runs: GET /orders/{orderId}")
  .addHelpText("after", "Docs: cake-shop docs orders get")
  .addHelpText("after", "To see the request, run: cake-shop orders get --schema")
  .action(function () {
    return runAction(async () => {
      const options = this.opts();
      const globals = this.optsWithGlobals();
      const client = { api, baseUrl: globals.baseUrl };

      const args = checkArgs({
        schema: OrdersGetCommandParams,
        values: { orderId: this.processedArgs[0] },
        names: { orderId: "<order-id>" },
      });

      const request = buildRequest(
        client,
        getApiOrdersOrderIdRequest({ path: { orderId: args.orderId } }),
      );

      if (options.dryRun === true) {
        printDryRun({ request });
      }

      const response = await withProgress("GET /orders/{orderId}", () => sendRequest(request));

      process.exitCode = await printResponse(response);
    });
  });
