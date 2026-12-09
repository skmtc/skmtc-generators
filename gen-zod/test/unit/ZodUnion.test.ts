import { assertEquals } from "@std/assert";
import { ZodUnion } from "../../src/ZodUnion.ts";
import { OasBoolean } from "@skmtc/core/OasBoolean";
import { OasDiscriminator } from "@skmtc/core/OasDiscriminator";
import { OasNumber } from "@skmtc/core/OasNumber";
import { OasObject } from "@skmtc/core/OasObject";
import { OasString } from "@skmtc/core/OasString";
import { OasUnion } from "@skmtc/core/OasUnion";
import type { Modifiers } from "@skmtc/core/Modifiers";
import type { OasRef } from "@skmtc/core/OasRef";
import type { OasSchema } from "@skmtc/core/OasSchema";
import { toGenerateContext } from "../helpers/toGenerateContext.ts";
import { toGeneratorOnlyKey } from "@skmtc/core/GeneratorKeys";
import { nothing, Present } from "@skmtc/core/Nothing";

const toZodUnion = ({
  members,
  discriminator,
  modifiers = { required: true },
}: {
  members: (OasSchema | OasRef<"schema">)[];
  discriminator?: OasDiscriminator;
  modifiers?: Modifiers;
}) =>
  new ZodUnion({
    context: toGenerateContext(),
    schema: new OasUnion({ ...OasUnion.filler, members, discriminator }),
    modifiers,
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: "/test",
  });

Deno.test("ZodUnion - simple union with two types", () => {
  const zodUnion = toZodUnion({
    members: [
      new OasString({ ...OasString.filler, enums: nothing, format: nothing }),
      new OasNumber(OasNumber.filler),
    ],
  });

  assertEquals(zodUnion.toString(), "z.union([z.string(), z.number()])");
});

Deno.test("ZodUnion - union with three types", () => {
  const zodUnion = toZodUnion({
    members: [
      new OasString({ ...OasString.filler, enums: nothing, format: nothing }),
      new OasNumber(OasNumber.filler),
      new OasBoolean(OasBoolean.filler),
    ],
  });

  assertEquals(
    zodUnion.toString(),
    "z.union([z.string(), z.number(), z.boolean()])",
  );
});

Deno.test("ZodUnion - nullable union", () => {
  const zodUnion = toZodUnion({
    members: [
      new OasString({ ...OasString.filler, enums: nothing, format: nothing }),
      new OasNumber(OasNumber.filler),
    ],
    modifiers: { required: true, nullable: true },
  });

  assertEquals(
    zodUnion.toString(),
    "z.union([z.string(), z.number()]).nullable()",
  );
});

Deno.test("ZodUnion - optional union", () => {
  const zodUnion = toZodUnion({
    members: [
      new OasString({ ...OasString.filler, enums: nothing, format: nothing }),
      new OasNumber(OasNumber.filler),
    ],
    modifiers: { required: false },
  });

  assertEquals(
    zodUnion.toString(),
    "z.union([z.string(), z.number()]).optional()",
  );
});

Deno.test("ZodUnion - union with discriminator", () => {
  const zodUnion = toZodUnion({
    members: [
      new OasObject({
        ...OasObject.filler,
        properties: {
          type: new OasString({ ...OasString.filler, enums: new Present(["cat"]), format: nothing }),
          meow: new OasBoolean(OasBoolean.filler),
        },
        required: ["type", "meow"],
        additionalProperties: undefined,
      }),
      new OasObject({
        ...OasObject.filler,
        properties: {
          type: new OasString({ ...OasString.filler, enums: new Present(["dog"]), format: nothing }),
          bark: new OasBoolean(OasBoolean.filler),
        },
        required: ["type", "bark"],
        additionalProperties: undefined,
      }),
    ],
    discriminator: new OasDiscriminator({ propertyName: "type" }),
  });

  assertEquals(
    zodUnion.toString(),
    "z.discriminatedUnion('type', [z.object({type: z.literal('cat'), meow: z.boolean()}), z.object({type: z.literal('dog'), bark: z.boolean()})])",
  );
});

const toPet = (
  { kind, nullable, kindEnums, required }: {
    kind: string;
    nullable?: boolean;
    kindEnums?: string[];
    required?: string[];
  },
) =>
  new OasObject({
    ...OasObject.filler,
    nullable,
    properties: {
      type: new OasString({ ...OasString.filler, enums: new Present(kindEnums ?? [kind]), format: nothing }),
      [kind]: new OasBoolean(OasBoolean.filler),
    },
    required: required ?? ["type", kind],
    additionalProperties: undefined,
  });

const toPetUnion = (members: OasObject[]) =>
  toZodUnion({
    members,
    discriminator: new OasDiscriminator({ propertyName: "type" }),
  });

// zod 4 types z.discriminatedUnion's options as objects: `.nullable()` on
// one fails to type-check (TS2322, Cloudflare's `pages_env_vars`).
Deno.test("ZodUnion - a discriminator with a nullable member renders z.union", () => {
  assertEquals(
    toPetUnion([toPet({ kind: "cat", nullable: true }), toPet({ kind: "dog" })])
      .toString(),
    "z.union([z.object({type: z.literal('cat'), cat: z.boolean()}).nullable(), z.object({type: z.literal('dog'), dog: z.boolean()})])",
  );
});

// zod 4 reads each option's literal values for the key when it first
// parses, and throws "Invalid discriminated union option" when one has none
// (seven of Cloudflare's discriminated unions).
Deno.test("ZodUnion - a discriminator whose property holds no literal renders z.union", () => {
  const plain = new OasObject({
    ...OasObject.filler,
    properties: { type: new OasString({ ...OasString.filler, enums: nothing, format: nothing }) },
    required: ["type"],
    additionalProperties: undefined,
  });

  assertEquals(
    toPetUnion([plain, toPet({ kind: "dog" })]).toString(),
    "z.union([z.object({type: z.string()}), z.object({type: z.literal('dog'), dog: z.boolean()})])",
  );
});

// zod 4 throws "Duplicate discriminator value" at the first parse.
Deno.test("ZodUnion - a discriminator value two members allow renders z.union", () => {
  assertEquals(
    toPetUnion([toPet({ kind: "cat" }), toPet({ kind: "kitten", kindEnums: ["cat"] })])
      .toString(),
    "z.union([z.object({type: z.literal('cat'), cat: z.boolean()}), z.object({type: z.literal('cat'), kitten: z.boolean()})])",
  );
});

Deno.test("ZodUnion - a member that does not require the discriminator renders z.union", () => {
  assertEquals(
    toPetUnion([toPet({ kind: "cat", required: ["cat"] }), toPet({ kind: "dog" })])
      .toString(),
    "z.union([z.object({type: z.literal('cat').optional(), cat: z.boolean()}), z.object({type: z.literal('dog'), dog: z.boolean()})])",
  );
});

// zod 4 takes the `.catchall` form as an option.
Deno.test("ZodUnion - a discriminator with a member holding a record stays discriminated", () => {
  const withRecord = new OasObject({
    ...OasObject.filler,
    properties: { type: new OasString({ ...OasString.filler, enums: new Present(["bag"]), format: nothing }) },
    required: ["type"],
    additionalProperties: new OasString({ ...OasString.filler, enums: nothing, format: nothing }),
  });

  assertEquals(
    toPetUnion([withRecord, toPet({ kind: "dog" })]).toString(),
    "z.discriminatedUnion('type', [z.object({type: z.literal('bag')}).catchall(z.string()), z.object({type: z.literal('dog'), dog: z.boolean()})])",
  );
});

Deno.test("ZodUnion - a discriminator over enums of several values stays discriminated", () => {
  assertEquals(
    toPetUnion([toPet({ kind: "cat", kindEnums: ["cat", "kitten"] }), toPet({ kind: "dog" })])
      .toString(),
    "z.discriminatedUnion('type', [z.object({type: z.enum(['cat', 'kitten']), cat: z.boolean()}), z.object({type: z.literal('dog'), dog: z.boolean()})])",
  );
});
