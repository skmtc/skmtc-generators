import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { printSchema } from "@/cli/lib/schema.ts";
import { getApiCategoriesRequest } from "@/sdk/getApiCategories.generated.ts";
import { printDryRun, printResponse } from "@/cli/lib/output.ts";
import { default as process } from "node:process";
import { runAction } from "@/cli/lib/run.ts";
import { withProgress } from "@/cli/lib/progress.ts";
import { api } from "@/sdk/api.generated.ts";
import { buildRequest, sendRequest } from "@/sdk/lib/request.ts";
import { Command } from "commander";

export const categoriesListCommand = new Command("list")
  .summary("List the categories.")
  .description("Lists the categories of cakes, each with the categories in it. It needs no key.")
  .exitOverride(exitOnCommanderError)

  .option("--dry-run", "Print the request and send nothing.")

  .option("--schema", "Print the request this command sends, and exit.")
  .on("option:schema", () =>
    printSchema({
      command: "categories list",
      method: "GET",
      path: "/categories",
      positionals: [],
      options: [],
      body: null,
      confirm: null,
      availability: null,
    }),
  )

  .addHelpText("after", "Runs: GET /categories")
  .addHelpText("after", "Docs: cake-shop docs categories list")
  .addHelpText("after", "To see the request, run: cake-shop categories list --schema")
  .action(function () {
    return runAction(async () => {
      const options = this.opts();
      const globals = this.optsWithGlobals();
      const client = { api, baseUrl: globals.baseUrl };

      const request = buildRequest(client, getApiCategoriesRequest());

      if (options.dryRun === true) {
        printDryRun({ request });
      }

      const response = await withProgress("GET /categories", () => sendRequest(request));

      process.exitCode = await printResponse(response);
    });
  });
