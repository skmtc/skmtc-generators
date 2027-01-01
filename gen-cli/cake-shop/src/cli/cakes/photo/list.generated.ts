import { Option, Command } from "commander";
import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { printSchema } from "@/cli/lib/schema.ts";
import { getApiCakesCakeIdPhotoRequest } from "@/sdk/getApiCakesCakeIdPhoto.generated.ts";
import { z } from "zod";
import { checkArgs } from "@/cli/lib/values.ts";
import { printDryRun, printResponse } from "@/cli/lib/output.ts";
import { default as process } from "node:process";
import { runAction } from "@/cli/lib/run.ts";
import { withProgress } from "@/cli/lib/progress.ts";
import { api } from "@/sdk/api.generated.ts";
import { buildRequest, sendRequest } from "@/sdk/lib/request.ts";

export const CakesPhotoListCommandParams = z.object({ cakeId: z.guid() });

export const cakesPhotoListCommand = new Command("list")
  .summary("Get the photo of a cake.")
  .description("Gets the photo of a cake as a PNG image.")
  .exitOverride(exitOnCommanderError)

  .addOption(new Option("--cake-id <value>", "The id of the cake.").makeOptionMandatory())

  .option("--dry-run", "Print the request and send nothing.")
  .option("--text", "Write the response as UTF-8 text, also to a terminal.")

  .option("--schema", "Print the request this command sends, and exit.")
  .on("option:schema", () =>
    printSchema({
      command: "cakes photo list",
      method: "GET",
      path: "/cakes/{cakeId}/photo",
      positionals: [],
      options: [{ name: "cake-id", in: "path", wire: "cakeId", required: true, kind: "string" }],
      body: null,
      confirm: null,
      availability: null,
    }),
  )

  .addHelpText("after", "Runs: GET /cakes/{cakeId}/photo")
  .addHelpText("after", "Docs: cake-shop docs cakes photo list")
  .addHelpText("after", "To see the request, run: cake-shop cakes photo list --schema")
  .action(function () {
    return runAction(async () => {
      const options = this.opts();
      const globals = this.optsWithGlobals();
      const client = { api, baseUrl: globals.baseUrl };

      const args = checkArgs({
        schema: CakesPhotoListCommandParams,
        values: { cakeId: options.cakeId },
        names: { cakeId: "--cake-id" },
      });

      const request = buildRequest(
        client,
        getApiCakesCakeIdPhotoRequest({ path: { cakeId: args.cakeId } }),
      );

      if (options.dryRun === true) {
        printDryRun({ request });
      }

      const response = await withProgress("GET /cakes/{cakeId}/photo", () => sendRequest(request));

      process.exitCode = await printResponse(response, { text: options.text === true });
    });
  });
