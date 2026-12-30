import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from "@std/assert";
import { ZodArray } from "../../src/ZodArray.ts";
import { OasString } from "@skmtc/core/OasString";
import { toGenerateContext } from "../helpers/toGenerateContext.ts";
import { OasArray } from "@skmtc/core/OasArray";
import { toGeneratorOnlyKey } from "@skmtc/core/GeneratorKeys";
import { nothing } from "@skmtc/core/Nothing";
import { fillers } from '@skmtc/core/testing'

Deno.test("ZodArray - array of strings", () => {
  const zodArray = new ZodArray({
    context: toGenerateContext(),
    schema: new OasArray({ ...fillers.OasArray, items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }) }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodArray.toString(), "z.array(z.string())");
});

Deno.test("ZodArray - nullable array", () => {
  const zodArray = new ZodArray({
    context: toGenerateContext(),
    schema: new OasArray({ ...fillers.OasArray, items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }) }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodArray.toString(), "z.array(z.string()).nullable()");
});

Deno.test("ZodArray - optional array", () => {
  const zodArray = new ZodArray({
    context: toGenerateContext(),
    schema: new OasArray({ ...fillers.OasArray, items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }) }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodArray.toString(), "z.array(z.string()).optional()");
});
