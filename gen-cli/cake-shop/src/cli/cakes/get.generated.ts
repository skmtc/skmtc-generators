import { Argument, Command } from "commander";
import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { printSchema } from "@/cli/lib/schema.ts";
import { getApiCakesCakeIdRequest } from "@/sdk/getApiCakesCakeId.generated.ts";
import { z } from "zod";
import { checkArgs } from "@/cli/lib/values.ts";
import { printDryRun, printResponse } from "@/cli/lib/output.ts";
import { default as process } from "node:process";
import { runAction } from "@/cli/lib/run.ts";
import { withProgress } from "@/cli/lib/progress.ts";
import { api } from "@/sdk/api.generated.ts";
import { buildRequest, sendRequest } from "@/sdk/lib/request.ts";

export const CakesGetCommandParams = z.object({ cakeId: z.guid() });

export const cakesGetCommand = new Command("get")
  .summary("Get a cake.")
  .description("Gets one cake.")
  .exitOverride(exitOnCommanderError)
  .addArgument(new Argument("<cake-id>", "The id of the cake."))

  .option("--dry-run", "Print the request and send nothing.")

  .option("--schema", "Print the request this command sends, and exit.")
  .on("option:schema", () =>
    printSchema({
      command: "cakes get",
      method: "GET",
      path: "/cakes/{cakeId}",
      positionals: [
        { name: "cake-id", in: "path", wire: "cakeId", required: true, kind: "string" },
      ],
      options: [],
      body: null,
      confirm: null,
      availability: null,
    }),
  )

  .addHelpText("after", "Runs: GET /cakes/{cakeId}")
  .addHelpText("after", "Docs: cake-shop docs cakes get")
  .addHelpText("after", "To see the request, run: cake-shop cakes get --schema")
  .action(function () {
    return runAction(async () => {
      const options = this.opts();
      const globals = this.optsWithGlobals();
      const client = { api, baseUrl: globals.baseUrl };

      const args = checkArgs({
        schema: CakesGetCommandParams,
        values: { cakeId: this.processedArgs[0] },
        names: { cakeId: "<cake-id>" },
      });

      const request = buildRequest(
        client,
        getApiCakesCakeIdRequest({ path: { cakeId: args.cakeId } }),
      );

      if (options.dryRun === true) {
        printDryRun({ request });
      }

      const response = await withProgress("GET /cakes/{cakeId}", () => sendRequest(request));

      process.exitCode = await printResponse(response);
    });
  });
