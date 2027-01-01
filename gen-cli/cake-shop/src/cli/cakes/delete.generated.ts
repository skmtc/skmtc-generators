import { Argument, Command } from "commander";
import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { printSchema } from "@/cli/lib/schema.ts";
import { deleteApiCakesCakeIdRequest } from "@/sdk/deleteApiCakesCakeId.generated.ts";
import { z } from "zod";
import { checkArgs } from "@/cli/lib/values.ts";
import { printDryRun, printResponse } from "@/cli/lib/output.ts";
import { confirmRequest } from "@/cli/lib/prompt.ts";
import { default as process } from "node:process";
import { runAction } from "@/cli/lib/run.ts";
import { withProgress } from "@/cli/lib/progress.ts";
import { api } from "@/sdk/api.generated.ts";
import { buildRequest, sendRequest } from "@/sdk/lib/request.ts";

export const CakesDeleteCommandParams = z.object({ cakeId: z.guid() });

export const cakesDeleteCommand = new Command("delete")
  .summary("Remove a cake.")
  .description("Removes a cake from the shop.")
  .exitOverride(exitOnCommanderError)
  .addArgument(new Argument("<cake-id>", "The id of the cake."))

  .option("--dry-run", "Print the request and send nothing.")

  .option("-f, --force", "Skip the confirmation question.")
  .option("--schema", "Print the request this command sends, and exit.")
  .on("option:schema", () =>
    printSchema({
      command: "cakes delete",
      method: "DELETE",
      path: "/cakes/{cakeId}",
      positionals: [
        { name: "cake-id", in: "path", wire: "cakeId", required: true, kind: "string" },
      ],
      options: [],
      body: null,
      confirm: "",
      availability: null,
    }),
  )

  .addHelpText("after", "Runs: DELETE /cakes/{cakeId}")
  .addHelpText("after", "Docs: cake-shop docs cakes delete")
  .addHelpText("after", "To see the request, run: cake-shop cakes delete --schema")
  .action(function () {
    return runAction(async () => {
      const options = this.opts();
      const globals = this.optsWithGlobals();
      const client = { api, baseUrl: globals.baseUrl };

      const args = checkArgs({
        schema: CakesDeleteCommandParams,
        values: { cakeId: this.processedArgs[0] },
        names: { cakeId: "<cake-id>" },
      });

      const request = buildRequest(
        client,
        deleteApiCakesCakeIdRequest({ path: { cakeId: args.cakeId } }),
      );

      if (options.dryRun === true) {
        printDryRun({ request });
      }

      await confirmRequest({
        sentence: "",
        requestLine: `${request.printable.method} ${request.printable.url}`,
        force: options.force === true,
      });
      const response = await withProgress("DELETE /cakes/{cakeId}", () => sendRequest(request));

      process.exitCode = await printResponse(response);
    });
  });
