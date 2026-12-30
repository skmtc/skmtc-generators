/**
 * A property with no schema (`{}`) is `z.unknown()`. `test/typecheck.test.ts`
 * parses a value against the output; these tests pin the text.
 */
import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from "@std/assert";
import { StackTrail } from "@skmtc/core/StackTrail";
import { toSchemaV3 } from "@skmtc/core/toSchemasV3";
import type { OpenAPIV3 } from "openapi-types";
import { toZodValue } from "../src/Zod.ts";
import { toGenerateContext } from "./helpers/toGenerateContext.ts";
import { toParseContext } from "./helpers/toParseContext.ts";

const render = (schema: OpenAPIV3.SchemaObject): string =>
  toZodValue({
    schema: toSchemaV3({
      schema,
      context: toParseContext(),
      stackTrail: new StackTrail(["TEST"]),
    }),
    destinationPath: normalizeWorkspacePath("/test"),
    required: true,
    context: toGenerateContext(),
  }).toString();

// The trap: zod 4 requires the key of a bare `z.unknown()` property to be
// present, so without `.optional()` a value that leaves the key out is
// refused. Zod 3 accepted it.
Deno.test("an optional property with no schema is optional", () => {
  assertEquals(
    render({ type: "object", properties: { extra: {} } }),
    "z.object({extra: z.unknown().optional()})",
  );
});

Deno.test("a required property with no schema is required", () => {
  assertEquals(
    render({ type: "object", required: ["extra"], properties: { extra: {} } }),
    "z.object({extra: z.unknown()})",
  );
});

Deno.test("the value of a record with no schema is not optional", () => {
  assertEquals(
    render({ type: "object", additionalProperties: true }),
    "z.record(z.string(), z.unknown())",
  );
  assertEquals(
    render({ type: "object", additionalProperties: {} }),
    "z.record(z.string(), z.unknown())",
  );
});

Deno.test("a record of any value beside named keys is the same from `true` and from `{}`", () => {
  const properties: OpenAPIV3.SchemaObject["properties"] = { id: { type: "string" } };
  const open = render({ type: "object", properties, additionalProperties: true });

  assertEquals(open, "z.object({id: z.string().optional()}).catchall(z.unknown())");
  assertEquals(render({ type: "object", properties, additionalProperties: {} }), open);
});
