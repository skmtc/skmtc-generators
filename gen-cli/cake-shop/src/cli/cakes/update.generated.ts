import { Option, Argument, Command } from "commander";
import { parseInteger, parseNumber, collectStrings, parseJson } from "@/cli/lib/parse.ts";
import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { printSchema } from "@/cli/lib/schema.ts";
import { updateApiCakesCakeIdRequest } from "@/sdk/updateApiCakesCakeId.generated.ts";
import { z } from "zod";
import { checkArgs } from "@/cli/lib/values.ts";
import {
  askText,
  bodyOption,
  requiredField,
  askedField,
  askEnum,
  bodyGroup,
  readBody,
} from "@/cli/lib/body.ts";
import { cake } from "@/types/cake.generated.ts";
import { printDryRun, printResponse } from "@/cli/lib/output.ts";
import { default as process } from "node:process";
import { runAction } from "@/cli/lib/run.ts";
import { withProgress } from "@/cli/lib/progress.ts";
import { api } from "@/sdk/api.generated.ts";
import { buildRequest, sendRequest } from "@/sdk/lib/request.ts";

export const CakesUpdateCommandParams = z.object({ cakeId: z.guid() });

export const cakesUpdateCommand = new Command("update")
  .summary("[deprecated] Replace a cake.")
  .description("Replaces each field of a cake. Use `updateCake` to change some of them.")
  .exitOverride(exitOnCommanderError)
  .addArgument(new Argument("<cake-id>", "The id of the cake."))

  .addOption(new Option("--name <value>", "(required in the body)"))
  .addOption(new Option("--sku <value>", "The stock number of the cake."))
  .addOption(
    new Option("--flavor <value>", "The flavor of a cake. (required in the body)").choices([
      "chocolate",
      "vanilla",
      "lemon",
      "carrot",
      "red-velvet",
    ]),
  )
  .addOption(
    new Option(
      "--price-amount <value>",
      "The amount in the smallest unit of the currency. (required in the body)",
    ).argParser(parseInteger),
  )
  .addOption(
    new Option("--price-currency <value>", "(required in the body)").choices(["EUR", "USD", "GBP"]),
  )
  .addOption(
    new Option("--layers <value>", "(required in the body) (default: 2)").argParser(parseInteger),
  )
  .addOption(new Option("--vegan", "(default: false)"))
  .addOption(new Option("--rating <value>", "").argParser(parseNumber))
  .addOption(new Option("--tags <value>", "").argParser(collectStrings))
  .addOption(new Option("--decoration <value>", "What is on top of a cake.").argParser(parseJson))
  .addOption(
    new Option("--nutrition <value>", "Grams in one slice, by nutrient.").argParser(parseJson),
  )
  .addOption(
    new Option("--recipe-notes <value>", "Notes for the bakers. The shop does not send them back."),
  )
  .addOption(new Option("--shape <value>", "Use `tags`. (deprecated)"))
  .addOption(new Option("--retired-at <value>", ""))

  .option(
    "--body <value>",
    "The whole body as JSON: inline, @file, or - for stdin. The body options are left out when it is given. The new cake.",
  )

  .option("--dry-run", "Print the request and send nothing.")

  .option("--schema", "Print the request this command sends, and exit.")
  .on("option:schema", () =>
    printSchema({
      command: "cakes update",
      method: "PUT",
      path: "/cakes/{cakeId}",
      positionals: [
        { name: "cake-id", in: "path", wire: "cakeId", required: true, kind: "string" },
      ],
      options: [
        { name: "name", in: "body", wire: "name", required: true, kind: "string" },
        { name: "sku", in: "body", wire: "sku", required: false, kind: "string" },
        { name: "flavor", in: "body", wire: "flavor", required: true, kind: "enum" },
        { name: "price-amount", in: "body", wire: "price.amount", required: true, kind: "integer" },
        {
          name: "price-currency",
          in: "body",
          wire: "price.currency",
          required: true,
          kind: "enum",
        },
        { name: "layers", in: "body", wire: "layers", required: true, kind: "integer" },
        { name: "vegan", in: "body", wire: "vegan", required: false, kind: "boolean" },
        { name: "rating", in: "body", wire: "rating", required: false, kind: "number" },
        { name: "tags", in: "body", wire: "tags", required: false, kind: "list" },
        { name: "decoration", in: "body", wire: "decoration", required: false, kind: "json" },
        { name: "nutrition", in: "body", wire: "nutrition", required: false, kind: "json" },
        { name: "recipe-notes", in: "body", wire: "recipeNotes", required: false, kind: "string" },
        { name: "shape", in: "body", wire: "shape", required: false, kind: "string" },
        { name: "retired-at", in: "body", wire: "retiredAt", required: false, kind: "string" },
      ],
      body: { mediaTypes: ["application/json"], required: true },
      confirm: null,
      availability: null,
    }),
  )

  .addHelpText("after", "Runs: PUT /cakes/{cakeId}")
  .addHelpText("after", "Docs: cake-shop docs cakes update")
  .addHelpText("after", "To see the request, run: cake-shop cakes update --schema")
  .action(function () {
    return runAction(async () => {
      const options = this.opts();
      const globals = this.optsWithGlobals();
      const client = { api, baseUrl: globals.baseUrl };

      const args = checkArgs({
        schema: CakesUpdateCommandParams,
        values: { cakeId: this.processedArgs[0] },
        names: { cakeId: "<cake-id>" },
      });
      const body = await readBody({
        source: options.body,
        fields: {
          name: askedField(requiredField(bodyOption("name", options.name)), askText("")),
          sku: bodyOption("sku", options.sku),
          flavor: askedField(
            requiredField(bodyOption("flavor", options.flavor)),
            askEnum("The flavor of a cake.", [
              "chocolate",
              "vanilla",
              "lemon",
              "carrot",
              "red-velvet",
            ]),
          ),
          price: bodyGroup("price", {
            amount: requiredField(bodyOption("price-amount", options.priceAmount)),
            currency: askedField(
              requiredField(bodyOption("price-currency", options.priceCurrency)),
              askEnum("", ["EUR", "USD", "GBP"]),
            ),
          }),
          layers: requiredField(bodyOption("layers", options.layers)),
          vegan: bodyOption("vegan", options.vegan),
          rating: bodyOption("rating", options.rating),
          tags: bodyOption("tags", options.tags),
          decoration: bodyOption("decoration", options.decoration),
          nutrition: bodyOption("nutrition", options.nutrition),
          recipeNotes: bodyOption("recipe-notes", options.recipeNotes),
          shape: bodyOption("shape", options.shape),
          retiredAt: bodyOption("retired-at", options.retiredAt),
        },
        schema: cake,
        dryRun: options.dryRun === true,
      });
      const request = buildRequest(
        client,
        updateApiCakesCakeIdRequest({ path: { cakeId: args.cakeId }, body }),
      );

      if (options.dryRun === true) {
        printDryRun({ request });
      }

      const response = await withProgress("PUT /cakes/{cakeId}", () => sendRequest(request));

      process.exitCode = await printResponse(response);
    });
  });
