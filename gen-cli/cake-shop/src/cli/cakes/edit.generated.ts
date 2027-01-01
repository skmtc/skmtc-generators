import { Option, Argument, Command } from "commander";
import { parseInteger } from "@/cli/lib/parse.ts";
import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { printSchema } from "@/cli/lib/schema.ts";
import { patchApiCakesCakeIdRequest } from "@/sdk/patchApiCakesCakeId.generated.ts";
import { z } from "zod";
import { checkArgs } from "@/cli/lib/values.ts";
import { bodyOption, bodyGroup, readBody } from "@/cli/lib/body.ts";
import { patchApiCakesCakeIdBody } from "@/types/patchApiCakesCakeIdBody.generated.ts";
import { printDryRun, printResponse } from "@/cli/lib/output.ts";
import { default as process } from "node:process";
import { runAction } from "@/cli/lib/run.ts";
import { withProgress } from "@/cli/lib/progress.ts";
import { api } from "@/sdk/api.generated.ts";
import { buildRequest, sendRequest } from "@/sdk/lib/request.ts";

export const CakesEditCommandParams = z.object({ cakeId: z.guid() });

export const cakesEditCommand = new Command("edit")
  .summary("Change a cake.")
  .description("Changes the fields of a cake that the body has.")
  .exitOverride(exitOnCommanderError)
  .addArgument(new Argument("<cake-id>", "The id of the cake."))

  .addOption(new Option("--name <value>", ""))
  .addOption(
    new Option(
      "--price-amount <value>",
      "The amount in the smallest unit of the currency.",
    ).argParser(parseInteger),
  )
  .addOption(new Option("--price-currency <value>", "").choices(["EUR", "USD", "GBP"]))
  .addOption(new Option("--vegan", ""))
  .option(
    "--body <value>",
    "The whole body as JSON: inline, @file, or - for stdin. The body options are left out when it is given. The fields to change.",
  )

  .option("--dry-run", "Print the request and send nothing.")

  .option("--schema", "Print the request this command sends, and exit.")
  .on("option:schema", () =>
    printSchema({
      command: "cakes edit",
      method: "PATCH",
      path: "/cakes/{cakeId}",
      positionals: [
        { name: "cake-id", in: "path", wire: "cakeId", required: true, kind: "string" },
      ],
      options: [
        { name: "name", in: "body", wire: "name", required: false, kind: "string" },
        {
          name: "price-amount",
          in: "body",
          wire: "price.amount",
          required: false,
          kind: "integer",
        },
        {
          name: "price-currency",
          in: "body",
          wire: "price.currency",
          required: false,
          kind: "enum",
        },
        { name: "vegan", in: "body", wire: "vegan", required: false, kind: "boolean" },
      ],
      body: { mediaTypes: ["application/json"], required: true },
      confirm: null,
      availability: null,
    }),
  )

  .addHelpText("after", "Runs: PATCH /cakes/{cakeId}")
  .addHelpText("after", "Docs: cake-shop docs cakes edit")
  .addHelpText("after", "To see the request, run: cake-shop cakes edit --schema")
  .action(function () {
    return runAction(async () => {
      const options = this.opts();
      const globals = this.optsWithGlobals();
      const client = { api, baseUrl: globals.baseUrl };

      const args = checkArgs({
        schema: CakesEditCommandParams,
        values: { cakeId: this.processedArgs[0] },
        names: { cakeId: "<cake-id>" },
      });
      const body = await readBody({
        source: options.body,
        fields: {
          name: bodyOption("name", options.name),
          price: bodyGroup("price", {
            amount: bodyOption("price-amount", options.priceAmount),
            currency: bodyOption("price-currency", options.priceCurrency),
          }),
          vegan: bodyOption("vegan", options.vegan),
        },
        schema: patchApiCakesCakeIdBody,
        dryRun: options.dryRun === true,
      });
      const request = buildRequest(
        client,
        patchApiCakesCakeIdRequest({ path: { cakeId: args.cakeId }, body }),
      );

      if (options.dryRun === true) {
        printDryRun({ request });
      }

      const response = await withProgress("PATCH /cakes/{cakeId}", () => sendRequest(request));

      process.exitCode = await printResponse(response);
    });
  });
