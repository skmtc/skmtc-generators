import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { fillers } from '@skmtc/core/testing'
import { assertEquals } from "@std/assert";
import { ZodString } from "../../src/ZodString.ts";
import { OasString, nothing, Present } from "@skmtc/core";
import { toGenerateContext } from "../helpers/toGenerateContext.ts";
import { toGeneratorOnlyKey } from "@skmtc/core";

Deno.test("ZodString - basic string type", () => {
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString(fillers.OasString),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.string()");
});

Deno.test("ZodString - single enum value", () => {
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: new Present(["value1"]), format: nothing }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), 'z.literal("value1")');
});

Deno.test("ZodString - multiple enum values", () => {
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString({
      ...fillers.OasString,
      enums: new Present(["val1", "val2", "val3"]),
      format: nothing,
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), 'z.enum(["val1", "val2", "val3"])');
});

Deno.test("ZodString - nullable string", () => {
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString(fillers.OasString),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.string().nullable()");
});

Deno.test("ZodString - optional string", () => {
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString(fillers.OasString),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.string().optional()");
});

Deno.test("ZodString - optional and nullable string", () => {
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString(fillers.OasString),
    modifiers: { required: false, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.string().nullable().optional()");
});

Deno.test("ZodString - with minLength", () => {
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString({
      ...fillers.OasString,
      enums: nothing,
      format: nothing,
      minLength: new Present(5),
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.string().min(5)");
});

Deno.test("ZodString - with maxLength", () => {
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString({
      ...fillers.OasString,
      enums: nothing,
      format: nothing,
      maxLength: new Present(100),
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.string().max(100)");
});

Deno.test("ZodString - with minLength and maxLength", () => {
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString({
      ...fillers.OasString,
      enums: nothing,
      format: nothing,
      minLength: new Present(5),
      maxLength: new Present(100),
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.string().min(5).max(100)");
});

Deno.test("ZodString - with minLength and maxLength and optional", () => {
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString({
      ...fillers.OasString,
      enums: nothing,
      format: nothing,
      minLength: new Present(5),
      maxLength: new Present(100),
    }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.string().min(5).max(100).optional()");
});

// Deno.test('ZodString - with date-time format', () => {
//   const zodString = new ZodString({
//     context: toGenerateContext(),
//     stringSchema: new OasString({ enums: undefined, format: 'date-time' }),
//     modifiers: { required: true, nullable: false },
//     generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-cli-zod' }),
//     destinationPath: '/test'
//   })

//   assertEquals(zodString.toString(), 'z.string().datetime()')
// })
