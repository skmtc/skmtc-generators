import { Option, Command } from "commander";
import { collectStrings, parseInteger } from "@/cli/lib/parse.ts";
import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { printSchema } from "@/cli/lib/schema.ts";
import { getApiCakesRequest } from "@/sdk/getApiCakes.generated.ts";
import { flavor } from "@/types/flavor.generated.ts";
import { z } from "zod";
import { checkArgs } from "@/cli/lib/values.ts";
import { printDryRun, printResponse } from "@/cli/lib/output.ts";
import { default as process } from "node:process";
import { runAction } from "@/cli/lib/run.ts";
import { withProgress } from "@/cli/lib/progress.ts";
import { api } from "@/sdk/api.generated.ts";
import { buildRequest, sendRequest } from "@/sdk/lib/request.ts";

export const CakesListCommandParams = z.object({
  flavor: flavor.optional(),
  vegan: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  limit: z.number().int().gte(1).lte(100).optional(),
  cursor: z.string().optional(),
  "X-Request-Id": z.guid().optional(),
});

export const cakesListCommand = new Command("list")
  .summary("List the cakes.")
  .description("Lists the cakes of the shop, one page at a time.")
  .exitOverride(exitOnCommanderError)

  .addOption(
    new Option("--flavor <value>", "Only cakes of this flavor.").choices([
      "chocolate",
      "vanilla",
      "lemon",
      "carrot",
      "red-velvet",
    ]),
  )
  .addOption(new Option("--vegan", "Only vegan cakes, or only the others."))
  .addOption(
    new Option(
      "--tags <value>",
      "Only cakes with each of these tags, with a comma between them.",
    ).argParser(collectStrings),
  )
  .addOption(
    new Option("--limit <value>", "How many cakes a page has. (default: 20)").argParser(
      parseInteger,
    ),
  )
  .addOption(new Option("--cursor <value>", "The cursor of the page, from the page before it."))
  .addOption(new Option("--x-request-id <value>", "An id that the shop writes to its logs."))

  .option("--dry-run", "Print the request and send nothing.")

  .option("--schema", "Print the request this command sends, and exit.")
  .on("option:schema", () =>
    printSchema({
      command: "cakes list",
      method: "GET",
      path: "/cakes",
      positionals: [],
      options: [
        { name: "flavor", in: "query", wire: "flavor", required: false, kind: "enum" },
        { name: "vegan", in: "query", wire: "vegan", required: false, kind: "boolean" },
        { name: "tags", in: "query", wire: "tags", required: false, kind: "list" },
        { name: "limit", in: "query", wire: "limit", required: false, kind: "integer" },
        { name: "cursor", in: "query", wire: "cursor", required: false, kind: "string" },
        {
          name: "x-request-id",
          in: "header",
          wire: "X-Request-Id",
          required: false,
          kind: "string",
        },
      ],
      body: null,
      confirm: null,
      availability: null,
    }),
  )

  .addHelpText("after", "Runs: GET /cakes")
  .addHelpText("after", "Docs: cake-shop docs cakes list")
  .addHelpText("after", "To see the request, run: cake-shop cakes list --schema")
  .action(function () {
    return runAction(async () => {
      const options = this.opts();
      const globals = this.optsWithGlobals();
      const client = { api, baseUrl: globals.baseUrl };

      const args = checkArgs({
        schema: CakesListCommandParams,
        values: {
          flavor: options.flavor,
          vegan: options.vegan,
          tags: options.tags,
          limit: options.limit,
          cursor: options.cursor,
          "X-Request-Id": options.xRequestId,
        },
        names: {
          flavor: "--flavor",
          vegan: "--vegan",
          tags: "--tags",
          limit: "--limit",
          cursor: "--cursor",
          "X-Request-Id": "--x-request-id",
        },
      });

      const request = buildRequest(
        client,
        getApiCakesRequest({
          query: {
            flavor: args.flavor,
            vegan: args.vegan,
            tags: args.tags,
            limit: args.limit,
            cursor: args.cursor,
          },
          headers: { "X-Request-Id": args["X-Request-Id"] },
        }),
      );

      if (options.dryRun === true) {
        printDryRun({ request });
      }

      const response = await withProgress("GET /cakes", () => sendRequest(request));

      process.exitCode = await printResponse(response);
    });
  });
