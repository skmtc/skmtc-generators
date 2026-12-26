import { assertEquals } from "@std/assert";
import { ZodArray } from "../../src/ZodArray.ts";
import { OasString } from "@skmtc/core/OasString";
import { toGenerateContext } from "../helpers/toGenerateContext.ts";
import { toGeneratorOnlyKey } from "@skmtc/core/GeneratorKeys";
import { nothing } from "@skmtc/core/Nothing";
import { fillers } from '@skmtc/core/testing'

Deno.test("ZodArray - array of strings", () => {
  const zodArray = new ZodArray({
    context: toGenerateContext(),
    items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: "/test",
  });

  assertEquals(zodArray.toString(), "z.array(z.string())");
});

Deno.test("ZodArray - nullable array", () => {
  const zodArray = new ZodArray({
    context: toGenerateContext(),
    items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: "/test",
  });

  assertEquals(zodArray.toString(), "z.array(z.string()).nullable()");
});

Deno.test("ZodArray - optional array", () => {
  const zodArray = new ZodArray({
    context: toGenerateContext(),
    items: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
    modifiers: { required: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: "/test",
  });

  assertEquals(zodArray.toString(), "z.array(z.string()).optional()");
});
