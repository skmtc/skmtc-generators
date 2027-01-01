import { parseFilePath } from "@/cli/lib/parse.ts";
import { Option, Argument, Command } from "commander";
import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { printSchema } from "@/cli/lib/schema.ts";
import { updateApiCakesCakeIdPhotoRequest } from "@/sdk/updateApiCakesCakeIdPhoto.generated.ts";
import { z } from "zod";
import { checkArgs } from "@/cli/lib/values.ts";
import { bodyOption, requiredField, fileField, readBody } from "@/cli/lib/body.ts";
import { updateApiCakesCakeIdPhotoBody } from "@/types/updateApiCakesCakeIdPhotoBody.generated.ts";
import { printDryRun, printResponse } from "@/cli/lib/output.ts";
import { default as process } from "node:process";
import { runAction } from "@/cli/lib/run.ts";
import { withProgress } from "@/cli/lib/progress.ts";
import { api } from "@/sdk/api.generated.ts";
import { buildRequest, sendRequest } from "@/sdk/lib/request.ts";

export const CakesPhotoUpdateCommandParams = z.object({ cakeId: z.guid() });

export const cakesPhotoUpdateCommand = new Command("update")
  .summary("Upload the photo of a cake.")
  .description("Stores a photo for a cake, in place of the photo that it has.")
  .exitOverride(exitOnCommanderError)
  .addArgument(new Argument("<cake-id>", "The id of the cake."))

  .addOption(new Option("--file <value>", "(required in the body)").argParser(parseFilePath))
  .addOption(new Option("--caption <value>", ""))
  .option(
    "--body <value>",
    "The whole body as JSON: inline, @file, or - for stdin. The body options are left out when it is given. The photo and its caption.",
  )

  .option("--dry-run", "Print the request and send nothing.")

  .option("--schema", "Print the request this command sends, and exit.")
  .on("option:schema", () =>
    printSchema({
      command: "cakes photo update",
      method: "PUT",
      path: "/cakes/{cakeId}/photo",
      positionals: [
        { name: "cake-id", in: "path", wire: "cakeId", required: true, kind: "string" },
      ],
      options: [
        { name: "file", in: "body", wire: "file", required: true, kind: "file" },
        { name: "caption", in: "body", wire: "caption", required: false, kind: "string" },
      ],
      body: { mediaTypes: ["multipart/form-data"], required: true },
      confirm: null,
      availability: null,
    }),
  )

  .addHelpText("after", "Runs: PUT /cakes/{cakeId}/photo")
  .addHelpText("after", "Docs: cake-shop docs cakes photo update")
  .addHelpText("after", "To see the request, run: cake-shop cakes photo update --schema")
  .action(function () {
    return runAction(async () => {
      const options = this.opts();
      const globals = this.optsWithGlobals();
      const client = { api, baseUrl: globals.baseUrl };

      const args = checkArgs({
        schema: CakesPhotoUpdateCommandParams,
        values: { cakeId: this.processedArgs[0] },
        names: { cakeId: "<cake-id>" },
      });
      const body = await readBody({
        source: options.body,
        fields: {
          file: fileField(requiredField(bodyOption("file", options.file))),
          caption: bodyOption("caption", options.caption),
        },
        schema: updateApiCakesCakeIdPhotoBody,
        dryRun: options.dryRun === true,
      });
      const request = buildRequest(
        client,
        updateApiCakesCakeIdPhotoRequest({ path: { cakeId: args.cakeId }, body }),
      );

      if (options.dryRun === true) {
        printDryRun({ request });
      }

      const response = await withProgress("PUT /cakes/{cakeId}/photo", () => sendRequest(request));

      process.exitCode = await printResponse(response);
    });
  });
