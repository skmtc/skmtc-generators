import { GenerateContext } from "@skmtc/core/GenerateContext";
import { OasDocument } from "@skmtc/core/OasDocument";
import type { SkmtcParsedDocument } from "@skmtc/core/SkmtcDocument";
import * as log from "@std/log/logger";
import { zodEntry } from "../../src/mod.ts";
import typescriptEntry from "@skmtc/gen-typescript";

type ToGenerateContextArgs = {
  oasDocument?: SkmtcParsedDocument;
};

export const toGenerateContext = (
  { oasDocument }: ToGenerateContextArgs = {},
) => {
  const context = new GenerateContext({
    document: oasDocument ?? { type: "oas", value: new OasDocument() },
    settings: undefined,
    logger: new log.Logger("test", "ERROR"),
    captureCurrentResult: () => {},
    toGeneratorConfigMap: () => ({
      // @ts-expect-error - factory-emitted transform is monomorphic over Acc
      "@skmtc/gen-zod": zodEntry,
      // gen-zod inserts a recursive model's type from gen-typescript.
      // @ts-expect-error - factory-emitted transform is monomorphic over Acc
      "@skmtc/gen-typescript": typescriptEntry,
    }),
  });

  return context;
};
