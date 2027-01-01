import { Argument, Command } from "commander";
import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { printSchema } from "@/cli/lib/schema.ts";
import { getApiCustomersCustomerIdRequest } from "@/sdk/getApiCustomersCustomerId.generated.ts";
import { z } from "zod";
import { checkArgs } from "@/cli/lib/values.ts";
import { printDryRun, printResponse } from "@/cli/lib/output.ts";
import { default as process } from "node:process";
import { runAction } from "@/cli/lib/run.ts";
import { withProgress } from "@/cli/lib/progress.ts";
import { api } from "@/sdk/api.generated.ts";
import { buildRequest, sendRequest } from "@/sdk/lib/request.ts";

export const CustomersGetCommandParams = z.object({ customerId: z.guid() });

export const customersGetCommand = new Command("get")
  .summary("Get a customer.")
  .description("Gets one customer.")
  .exitOverride(exitOnCommanderError)
  .addArgument(new Argument("<customer-id>", "The id of the customer."))

  .option("--dry-run", "Print the request and send nothing.")

  .option("--schema", "Print the request this command sends, and exit.")
  .on("option:schema", () =>
    printSchema({
      command: "customers get",
      method: "GET",
      path: "/customers/{customerId}",
      positionals: [
        { name: "customer-id", in: "path", wire: "customerId", required: true, kind: "string" },
      ],
      options: [],
      body: null,
      confirm: null,
      availability: null,
    }),
  )

  .addHelpText("after", "Runs: GET /customers/{customerId}")
  .addHelpText("after", "Docs: cake-shop docs customers get")
  .addHelpText("after", "To see the request, run: cake-shop customers get --schema")
  .action(function () {
    return runAction(async () => {
      const options = this.opts();
      const globals = this.optsWithGlobals();
      const client = { api, baseUrl: globals.baseUrl };

      const args = checkArgs({
        schema: CustomersGetCommandParams,
        values: { customerId: this.processedArgs[0] },
        names: { customerId: "<customer-id>" },
      });

      const request = buildRequest(
        client,
        getApiCustomersCustomerIdRequest({ path: { customerId: args.customerId } }),
      );

      if (options.dryRun === true) {
        printDryRun({ request });
      }

      const response = await withProgress("GET /customers/{customerId}", () =>
        sendRequest(request),
      );

      process.exitCode = await printResponse(response);
    });
  });
