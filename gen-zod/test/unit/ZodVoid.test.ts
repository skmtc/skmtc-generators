import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from "@std/assert";
import { ZodVoid } from "../../src/ZodVoid.ts";
import { toGenerateContext } from "../helpers/toGenerateContext.ts";
import { toGeneratorOnlyKey } from "@skmtc/core/GeneratorKeys";

Deno.test("ZodVoid - basic void type", () => {
  const zodVoid = new ZodVoid({
    context: toGenerateContext(),
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodVoid.toString(), "z.void()");
});
