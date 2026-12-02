/**
 * `coerce`: the schema of a value that arrives as text, such as a query
 * parameter. `gen-hono/test/typecheck.test.ts` shows that the output parses
 * real requests; these tests pin the text.
 */
import { assertEquals } from "@std/assert";
import { StackTrail } from "@skmtc/core/StackTrail";
import { toSchemaV3 } from "@skmtc/core/toSchemasV3";
import type { OpenAPIV3 } from "openapi-types";
import { toZodValue } from "../src/Zod.ts";
import { toGenerateContext } from "./helpers/toGenerateContext.ts";
import { toParseContext } from "./helpers/toParseContext.ts";

const coerced = (schema: OpenAPIV3.SchemaObject, required = true): string =>
  toZodValue({
    schema: toSchemaV3({
      schema,
      context: toParseContext(),
      stackTrail: new StackTrail(["TEST"]),
    }),
    destinationPath: "/test",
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
