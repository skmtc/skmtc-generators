import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from "@std/assert";
import { ZodString } from "../../src/ZodString.ts";
import { OasString } from "@skmtc/core/OasString";
import { toGenerateContext } from "../helpers/toGenerateContext.ts";
import { toGeneratorOnlyKey } from "@skmtc/core/GeneratorKeys";
import type { Modifiers } from "@skmtc/core/Modifiers";
import { nothing, Present } from "@skmtc/core/Nothing";
import { formatSchemas, resetCustomFormats, setCustomFormats } from "../../src/formats.ts";
import { toZodEntry, zodEntry } from "../../src/mod.ts";
import { fillers } from '@skmtc/core/testing'

Deno.test("ZodString - basic string type", () => {
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString(fillers.OasString),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.string()");
});

Deno.test("ZodString - single enum value", () => {
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, enums: new Present(["value1"]), format: nothing }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.literal('value1')");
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
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.enum(['val1', 'val2', 'val3'])");
});

Deno.test("ZodString - nullable string", () => {
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString(fillers.OasString),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.string().nullable()");
});

Deno.test("ZodString - optional string", () => {
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString(fillers.OasString),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.string().optional()");
});

Deno.test("ZodString - optional and nullable string", () => {
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString(fillers.OasString),
    modifiers: { required: false, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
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
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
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
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.string().max(100)");
});

Deno.test("ZodString - maxLength 0 keeps its check", () => {
  // The trap: 0 is falsy, and a schema with it accepts only the empty string.
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString({ ...fillers.OasString, maxLength: new Present(0) }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.string().max(0)");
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
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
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
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.string().min(5).max(100).optional()");
});

Deno.test("ZodString - an enum drops its length checks, which z.enum has no method for", () => {
  // Cloudflare's firewall mode: `enum` beside `maxLength: 12` rendered
  // `z.enum([…]).max(12)`, which fails to type-check (TS2339).
  const zodString = new ZodString({
    context: toGenerateContext(),
    stringSchema: new OasString({
      ...fillers.OasString,
      enums: new Present(["block", "challenge"]),
      format: nothing,
      maxLength: new Present(12),
    }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodString.toString(), "z.enum(['block', 'challenge']).optional()");
});

const toZodString = (stringSchema: OasString, modifiers: Modifiers = { required: true, nullable: false }) =>
  new ZodString({
    context: toGenerateContext(),
    stringSchema,
    modifiers,
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

// Written out, not read from `formatSchemas`, so a wrong entry there fails.
const mappedFormats: Array<[string, string]> = [
  // The trap: RFC 3339 allows an offset, and z.iso.datetime() refuses one
  // without `offset: true`.
  ["date-time", "z.iso.datetime({ offset: true })"],
  ["date", "z.iso.date()"],
  ["duration", "z.iso.duration()"],
  ["email", "z.email()"],
  ["uri", "z.url()"],
  ["uuid", "z.guid()"],
  ["ipv4", "z.ipv4()"],
  ["ipv6", "z.ipv6()"],
];

for (const [format, expected] of mappedFormats) {
  Deno.test(`ZodString - format ${format} renders ${expected}`, () => {
    assertEquals(toZodString(new OasString({ ...fillers.OasString, format: new Present(format) })).toString(), expected);
  });
}

Deno.test("ZodString - every format in formatSchemas has a test", () => {
  assertEquals([...formatSchemas.keys()].sort(),mappedFormats.map(([format]) => format).sort());
});

Deno.test("ZodString - a format Zod 4 has no check for stays z.string()", () => {
  assertEquals(toZodString(new OasString({ ...fillers.OasString, format: new Present("uri-template") })).toString(), "z.string()");
});

// The trap: a format name such as `constructor` is a key of every object.
Deno.test("ZodString - a format named after an Object.prototype key stays z.string()", () => {
  assertEquals(toZodString(new OasString({ ...fillers.OasString, format: new Present("constructor") })).toString(), "z.string()");
});

Deno.test("ZodString - a format that a project sets goes over the default, and a reset removes it", () => {
  const binary = new OasString({ ...fillers.OasString, format: new Present("binary") });
  const email = new OasString({ ...fillers.OasString, format: new Present("email") });

  assertEquals(toZodString(binary).toString(), "z.string()");

  setCustomFormats({ binary: "z.file()", email: "z.string()" });

  try {
    assertEquals(toZodString(binary).toString(), "z.file()");
    assertEquals(toZodString(email).toString(), "z.string()");
    // A format that the project did not set keeps its default.
    assertEquals(toZodString(new OasString({ ...fillers.OasString, format: new Present("uuid") })).toString(), "z.guid()");
  } finally {
    resetCustomFormats();
  }

  assertEquals(toZodString(binary).toString(), "z.string()");
  assertEquals(toZodString(email).toString(), "z.email()");
});

Deno.test("ZodString - the formats of toZodEntry go over the defaults", () => {
  const binary = new OasString({ ...fillers.OasString, format: new Present("binary") });
  const entry = toZodEntry({ formats: { binary: "z.file()" } });

  try {
    assertEquals(entry.id, zodEntry.id);
    assertEquals(toZodString(binary).toString(), "z.file()");
  } finally {
    resetCustomFormats();
  }
});

Deno.test("ZodString - a format keeps its length checks and modifiers", () => {
  const zodString = toZodString(
    new OasString({ ...fillers.OasString, format: new Present("email"), minLength: new Present(3), maxLength: new Present(20) }),
    { required: false, nullable: true },
  );

  assertEquals(zodString.toString(), "z.email().min(3).max(20).nullable().optional()");
});

Deno.test("ZodString - a pattern renders .regex() with the u flag", () => {
  assertEquals(
    toZodString(new OasString({ ...fillers.OasString, pattern: new Present("^[a-z/]+$") })).toString(),
    "z.string().regex(/^[a-z/]+$/u)",
  );
});

Deno.test("ZodString - a pattern valid only without the u flag renders without it", () => {
  assertEquals(
    toZodString(new OasString({ ...fillers.OasString, pattern: new Present("^a\\-b$") })).toString(),
    "z.string().regex(/^a\\-b$/)",
  );
});

Deno.test("ZodString - a pattern comes after the format and the lengths", () => {
  assertEquals(
    toZodString(new OasString({ ...fillers.OasString, format: new Present("email"), maxLength: new Present(20), pattern: new Present("@example\\.com$") })).toString(),
    "z.email().max(20).regex(/@example\\.com$/u)",
  );
});

Deno.test("ZodString - a pattern JavaScript rejects is left out, with a comment", () => {
  assertEquals(
    toZodString(new OasString({ ...fillers.OasString, pattern: new Present("(?i)abc") })).toString(),
    "/**\n * pattern '(?i)abc' is not a JavaScript regex, so it is not checked\n */\nz.string()",
  );
});

Deno.test("ZodString - minLength 0 checks nothing, so it renders no .min()", () => {
  assertEquals(toZodString(new OasString({ ...fillers.OasString, minLength: new Present(0) })).toString(), "z.string()");
});

Deno.test("ZodString - an empty pattern checks nothing, so it renders no .regex() and no comment", () => {
  const zodString = toZodString(new OasString({ ...fillers.OasString, pattern: new Present("") }));

  assertEquals(zodString.skippedPattern, nothing);
  assertEquals(zodString.toString(), "z.string()");
});

Deno.test("ZodString - an enum beside a pattern JavaScript rejects does not skip or warn", () => {
  const zodString = toZodString(new OasString({ ...fillers.OasString, enums: new Present(["a", "b"]), pattern: new Present("(?i)abc") }));

  assertEquals(zodString.skippedPattern, nothing);
  assertEquals(zodString.toString(), "z.enum(['a', 'b'])");
});

Deno.test("ZodString - an enum drops its format and pattern checks", () => {
  assertEquals(
    toZodString(new OasString({ ...fillers.OasString, enums: new Present(["a@example.com", "b@example.com"]), format: new Present("email"), pattern: new Present("^x") }))
      .toString(),
    "z.enum(['a@example.com', 'b@example.com'])",
  );
});
