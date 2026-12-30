import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from "@std/assert";
import { ZodBoolean } from "../../src/ZodBoolean.ts";
import { toGenerateContext } from "../helpers/toGenerateContext.ts";
import { OasBoolean } from "@skmtc/core/OasBoolean";
import { toGeneratorOnlyKey } from "@skmtc/core/GeneratorKeys";
import { Present } from "@skmtc/core/Nothing";
import { fillers } from '@skmtc/core/testing'

const generatorKey = toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" });

Deno.test("ZodBoolean - basic boolean type", () => {
  const zodBoolean = new ZodBoolean({
    context: toGenerateContext(),
    modifiers: { required: true, nullable: false },
    schema: new OasBoolean(fillers.OasBoolean),
    generatorKey,
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodBoolean.toString(), "z.boolean()");
});

Deno.test("ZodBoolean - nullable boolean", () => {
  const zodBoolean = new ZodBoolean({
    context: toGenerateContext(),
    modifiers: { required: true, nullable: true },
    schema: new OasBoolean(fillers.OasBoolean),
    generatorKey,
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodBoolean.toString(), "z.boolean().nullable()");
});

Deno.test("ZodBoolean - optional boolean", () => {
  const zodBoolean = new ZodBoolean({
    context: toGenerateContext(),
    modifiers: { required: false, nullable: false },
    schema: new OasBoolean(fillers.OasBoolean),
    generatorKey,
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodBoolean.toString(), "z.boolean().optional()");
});

Deno.test("ZodBoolean - optional and nullable boolean", () => {
  const zodBoolean = new ZodBoolean({
    context: toGenerateContext(),
    modifiers: { required: false, nullable: true },
    schema: new OasBoolean(fillers.OasBoolean),
    generatorKey,
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodBoolean.toString(), "z.boolean().nullable().optional()");
});

Deno.test("ZodBoolean - single-value enum [true] emits z.literal(true)", () => {
  // Closes the boolean half of friction #17. A consumer-side
  // discriminated union like `z.discriminatedUnion('isLocked',
  // [z.object({isLocked: z.literal(false), ...}), z.object({isLocked:
  // z.literal(true), lockedBy, ...})])` requires literal-boolean
  // narrowing to recover field-level access after a tag check —
  // emitting `z.boolean()` would erase that.
  const zodBoolean = new ZodBoolean({
    context: toGenerateContext(),
    modifiers: { required: true, nullable: false },
    schema: new OasBoolean({ ...fillers.OasBoolean, enums: new Present([true]) }),
    generatorKey,
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodBoolean.toString(), "z.literal(true)");
});

Deno.test("ZodBoolean - single-value enum [false] emits z.literal(false)", () => {
  const zodBoolean = new ZodBoolean({
    context: toGenerateContext(),
    modifiers: { required: true, nullable: false },
    schema: new OasBoolean({ ...fillers.OasBoolean, enums: new Present([false]) }),
    generatorKey,
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodBoolean.toString(), "z.literal(false)");
});

Deno.test(
  "ZodBoolean - multi-value enum [true, false] falls back to z.boolean()",
  () => {
    // Both-values enum carries no extra info vs an unconstrained
    // boolean. Matches the convention `ZodNumber` uses for the
    // "more than one value" case.
    const zodBoolean = new ZodBoolean({
      context: toGenerateContext(),
      modifiers: { required: true, nullable: false },
      schema: new OasBoolean({ ...fillers.OasBoolean, enums: new Present([true, false]) }),
      generatorKey,
      destinationPath: normalizeWorkspacePath("/test"),
    });

    assertEquals(zodBoolean.toString(), "z.boolean()");
  },
);

Deno.test(
  "ZodBoolean - literal enum composes with nullable/optional modifiers",
  () => {
    // Modifiers apply uniformly across the `z.literal(...)` and
    // `z.boolean()` paths, so a `enum: [true]` nullable optional
    // schema reads `z.literal(true).nullable().optional()`.
    const zodBoolean = new ZodBoolean({
      context: toGenerateContext(),
      modifiers: { required: false, nullable: true },
      schema: new OasBoolean({ ...fillers.OasBoolean, enums: new Present([true]) }),
      generatorKey,
      destinationPath: normalizeWorkspacePath("/test"),
    });

    assertEquals(
      zodBoolean.toString(),
      "z.literal(true).nullable().optional()",
    );
  },
);
