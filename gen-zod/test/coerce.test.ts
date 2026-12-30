/**
 * `coerce`: the schema of a value that arrives as text, such as a query
 * parameter. `gen-hono/test/typecheck.test.ts` shows that the output parses
 * real requests; these tests pin the text.
 */
import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from "@std/assert";
import { StackTrail } from "@skmtc/core/StackTrail";
import { toSchemaV3 } from "@skmtc/core/toSchemasV3";
import type { OpenAPIV3 } from "openapi-types";
import type { RefName } from "@skmtc/core/RefName";
import { toSchemaComponentRef } from "@skmtc/core/refFns";
import { toZodValue } from "../src/Zod.ts";
import { ZodProjection } from "../src/ZodProjection.ts";
import { toGenerateContext } from "./helpers/toGenerateContext.ts";
import { toParseContext } from "./helpers/toParseContext.ts";

const coerced = (schema: OpenAPIV3.SchemaObject, required = true): string =>
  toZodValue({
    schema: toSchemaV3({
      schema,
      context: toParseContext(),
      stackTrail: new StackTrail(["TEST"]),
    }),
    destinationPath: normalizeWorkspacePath("/test"),
    required,
    context: toGenerateContext(),
    coerce: true,
  }).toString();

Deno.test("coerce - a number is read from its text and keeps its constraints", () => {
  assertEquals(
    coerced({ type: "number", minimum: 1 }),
    "z.preprocess((value) => typeof value === \"string\" && value.trim() === \"\" ? undefined : value, z.coerce.number().gte(1))",
  );
});

// The trap: `Number("")` is 0, so `?page=` would reach the handler as 0.
Deno.test("coerce - an integer is read from its text, and blank text is no number", () => {
  assertEquals(
    coerced({ type: "integer" }),
    "z.preprocess((value) => typeof value === \"string\" && value.trim() === \"\" ? undefined : value, z.coerce.number().int())",
  );
});

// The trap: `z.coerce.boolean()` reads the text `false` as true.
Deno.test("coerce - a boolean is read from the words true and false", () => {
  assertEquals(coerced({ type: "boolean" }), "z.stringbool()");
});

Deno.test("coerce - a string is as it is", () => {
  assertEquals(coerced({ type: "string" }), "z.string()");
});

Deno.test("coerce - an array takes one value as well as several, and coerces its items", () => {
  assertEquals(
    coerced({ type: "array", items: { type: "integer" } }),
    "z.preprocess((value) => Array.isArray(value) ? value : [value], z.array(z.preprocess((value) => typeof value === \"string\" && value.trim() === \"\" ? undefined : value, z.coerce.number().int())))",
  );
});

Deno.test("coerce - it reaches the properties of an object, and an optional one stays optional", () => {
  assertEquals(
    coerced({
      type: "object",
      required: ["page"],
      properties: { page: { type: "integer" }, all: { type: "boolean" } },
    }),
    "z.object({page: z.preprocess((value) => typeof value === \"string\" && value.trim() === \"\" ? undefined : value, z.coerce.number().int()), all: z.stringbool().optional()})",
  );
});

Deno.test("coerce - it reaches the members of a union", () => {
  assertEquals(
    coerced({ oneOf: [{ type: "integer" }, { type: "string" }] }),
    "z.union([z.preprocess((value) => typeof value === \"string\" && value.trim() === \"\" ? undefined : value, z.coerce.number().int()), z.string()])",
  );
});

const models: Record<string, OpenAPIV3.SchemaObject> = {
  PageSize: { type: "integer", minimum: 1 },
  Mode: { type: "string", enum: ["fast", "slow"] },
  Tree: {
    type: "object",
    properties: {
      depth: { type: "integer" },
      children: { type: "array", items: { $ref: "#/components/schemas/Tree" } },
    },
  },
  Query: {
    type: "object",
    properties: {
      page: { $ref: "#/components/schemas/PageSize" },
      mode: { $ref: "#/components/schemas/Mode" },
      tree: { $ref: "#/components/schemas/Tree" },
    },
  },
};

const toModelsContext = () =>
  toGenerateContext({
    oasDocument: toParseContext({ schemas: models }).parse(new StackTrail(["TEST"])),
  });

// The trap: a model reads JSON, so `pageSize` refuses the text `10`.
Deno.test("coerce - a $ref is the twin of its model that reads text, and a string model has no twin", () => {
  const context = toModelsContext();

  assertEquals(
    toZodValue({
      schema: context.resolveSchemaRefOnce(toSchemaComponentRef("Query" as RefName)),
      destinationPath: normalizeWorkspacePath("/test"),
      required: true,
      context,
      coerce: true,
    }).toString(),
    "z.object({page: pageSizeFromString.optional(), mode: mode.optional(), tree: treeFromString.optional()})",
  );
});

Deno.test("coerce - the twin coerces what its model holds, and refers to the twin of each model in it", () => {
  const context = toModelsContext();

  const toTwin = (name: string) =>
    context.insert({ projection: ZodProjection, ref: toSchemaComponentRef(name as RefName), variant: "main",
      options: { coerce: true }
});

  assertEquals(
    toTwin("PageSize").toValue().toString(),
    "z.preprocess((value) => typeof value === \"string\" && value.trim() === \"\" ? undefined : value, z.coerce.number().int().gte(1))",
  );
  assertEquals(toTwin("PageSize").toName(), "pageSizeFromString");
  assertEquals(
    toTwin("Tree").toValue().toString(),
    "z.object({depth: z.preprocess((value) => typeof value === \"string\" && value.trim() === \"\" ? undefined : value, z.coerce.number().int()).optional(), get children() { return z.preprocess((value) => Array.isArray(value) ? value : [value], z.array(treeFromString)).optional() }})",
  );
});

Deno.test("coerce - without it a $ref is its model", () => {
  const context = toModelsContext();

  assertEquals(
    toZodValue({
      schema: context.resolveSchemaRefOnce(toSchemaComponentRef("Query" as RefName)),
      destinationPath: normalizeWorkspacePath("/test"),
      required: true,
      context,
    }).toString(),
    "z.object({page: pageSize.optional(), mode: mode.optional(), tree: tree.optional()})",
  );
});
