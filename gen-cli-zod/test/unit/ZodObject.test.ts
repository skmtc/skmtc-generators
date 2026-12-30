import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from "@std/assert";
import { ZodObject } from "../../src/ZodObject.ts";
import { OasNumber } from "@skmtc/core/OasNumber";
import { OasObject } from "@skmtc/core/OasObject";
import { OasString } from "@skmtc/core/OasString";
import { toGenerateContext } from "../helpers/toGenerateContext.ts";
import { toGeneratorOnlyKey } from "@skmtc/core/GeneratorKeys";
import { nothing, Present } from "@skmtc/core/Nothing";
import { fillers } from '@skmtc/core/testing'

Deno.test("ZodObject - simple object with required properties", () => {
  const zodObject = new ZodObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {
        id: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
        name: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
      },
      required: ["id", "name"],
      additionalProperties: nothing,
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(
    zodObject.toString(),
    "z.object({id: z.string(), name: z.string()})",
  );
});

Deno.test("ZodObject - object with optional properties", () => {
  const zodObject = new ZodObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {
        id: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
        description: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
      },
      required: ["id"],
      additionalProperties: nothing,
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(
    zodObject.toString(),
    "z.object({id: z.string(), description: z.string().optional()})",
  );
});

Deno.test("ZodObject - empty object", () => {
  const zodObject = new ZodObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {},
      required: [],
      additionalProperties: nothing,
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodObject.toString(), "z.object({})");
});

Deno.test("ZodObject - object with additionalProperties", () => {
  const zodObject = new ZodObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {},
      required: [],
      additionalProperties: new Present(new OasString({
        ...fillers.OasString,
        enums: nothing,
        format: nothing,
      })),
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodObject.toString(), "z.record(z.string(), z.string())");
});

Deno.test("ZodObject - object with properties and additionalProperties", () => {
  const zodObject = new ZodObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {
        id: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
      },
      required: ["id"],
      additionalProperties: new Present(new OasNumber(fillers.OasNumber)),
    }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(
    zodObject.toString(),
    "z.object({id: z.string()}).and(z.record(z.string(), z.number()))",
  );
});

Deno.test("ZodObject - nullable object", () => {
  const zodObject = new ZodObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {
        id: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
      },
      required: ["id"],
      additionalProperties: nothing,
    }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodObject.toString(), "z.object({id: z.string()}).nullable()");
});

Deno.test("ZodObject - optional object", () => {
  const zodObject = new ZodObject({
    context: toGenerateContext(),
    objectSchema: new OasObject({
      ...fillers.OasObject,
      properties: {
        id: new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
      },
      required: ["id"],
      additionalProperties: nothing,
    }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodObject.toString(), "z.object({id: z.string()}).optional()");
});
