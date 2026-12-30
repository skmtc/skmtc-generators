import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from "@std/assert";
import { ZodUnknown } from "../../src/ZodUnknown.ts";
import { toGenerateContext } from "../helpers/toGenerateContext.ts";
import { toGeneratorOnlyKey } from "@skmtc/core/GeneratorKeys";
import { OasUnknown } from "@skmtc/core/OasUnknown";
import { fillers } from "@skmtc/core/testing";

Deno.test("ZodUnknown - basic unknown type", () => {
  const zodUnknown = new ZodUnknown({
    context: toGenerateContext(),
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
    schema: new OasUnknown(fillers.OasUnknown),
  });

  assertEquals(zodUnknown.toString(), "z.unknown()");
});
