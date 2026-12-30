import { assertEquals } from "@std/assert";
import { ZodUnion } from "../../src/ZodUnion.ts";
import {
  OasBoolean,
  OasDiscriminator,
  OasNumber,
  OasObject,
  OasString,
  OasUnion,
  nothing,
  Present,
} from "@skmtc/core";
import { toGenerateContext } from "../helpers/toGenerateContext.ts";
import { toGeneratorOnlyKey } from "@skmtc/core";

Deno.test("ZodUnion - simple union with two types", () => {
  const zodUnion = new ZodUnion({
    context: toGenerateContext(),
    union: new OasUnion({
      ...OasUnion.filler,
      members: [
      new OasString({ ...OasString.filler, enums: nothing, format: nothing }),
      new OasNumber(OasNumber.filler),
    ],
      discriminator: undefined }),
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: "/test",
  });

  assertEquals(zodUnion.toString(), "z.union([z.string(), z.number()])");
});

Deno.test("ZodUnion - union with three types", () => {
  const zodUnion = new ZodUnion({
    context: toGenerateContext(),
    union: new OasUnion({
      ...OasUnion.filler,
      members: [
      new OasString({ ...OasString.filler, enums: nothing, format: nothing }),
      new OasNumber(OasNumber.filler),
      new OasBoolean(OasBoolean.filler),
    ],
      discriminator: undefined }),
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: "/test",
  });

  assertEquals(
    zodUnion.toString(),
    "z.union([z.string(), z.number(), z.boolean()])",
  );
});

Deno.test("ZodUnion - nullable union", () => {
  const zodUnion = new ZodUnion({
    context: toGenerateContext(),
    union: new OasUnion({
      ...OasUnion.filler,
      members: [
      new OasString({ ...OasString.filler, enums: nothing, format: nothing }),
      new OasNumber(OasNumber.filler),
    ],
      discriminator: undefined }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: "/test",
  });

  assertEquals(
    zodUnion.toString(),
    "z.union([z.string(), z.number()]).nullable()",
  );
});

Deno.test("ZodUnion - optional union", () => {
  const zodUnion = new ZodUnion({
    context: toGenerateContext(),
    union: new OasUnion({
      ...OasUnion.filler,
      members: [
      new OasString({ ...OasString.filler, enums: nothing, format: nothing }),
      new OasNumber(OasNumber.filler),
    ],
      discriminator: undefined }),
    modifiers: { required: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: "/test",
  });

  assertEquals(
    zodUnion.toString(),
    "z.union([z.string(), z.number()]).optional()",
  );
});

Deno.test("ZodUnion - union with discriminator", () => {
  const zodUnion = new ZodUnion({
    context: toGenerateContext(),
    union: new OasUnion({
      ...OasUnion.filler,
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
      discriminator: new OasDiscriminator({ propertyName: "type" }) }),
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: "/test",
  });

  assertEquals(
    zodUnion.toString(),
    'z.discriminatedUnion("type", [z.object({type: z.literal("cat"), meow: z.boolean()}), z.object({type: z.literal("dog"), bark: z.boolean()})])',
  );
});

const pets = (cat: OasObject) =>
  new ZodUnion({
    context: toGenerateContext(),
    union: new OasUnion({
      ...OasUnion.filler,
      members: [
        cat,
        new OasObject({
          ...OasObject.filler,
          properties: { type: new OasString({ ...OasString.filler, enums: new Present(["dog"]), format: nothing }) },
          required: ["type"],
          additionalProperties: undefined,
        }),
      ],
      discriminator: new OasDiscriminator({ propertyName: "type" }),
    }),
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: "/test",
  });

Deno.test("ZodUnion - a member with additionalProperties renders z.union, as zod cannot discriminate an intersection", () => {
  const zodUnion = pets(
    new OasObject({
      ...OasObject.filler,
      properties: { type: new OasString({ ...OasString.filler, enums: new Present(["cat"]), format: nothing }) },
      required: ["type"],
      additionalProperties: new OasString({ ...OasString.filler, enums: nothing, format: nothing }),
    }),
  );

  // The trap: core's isDiscriminable says yes; only the clone's render rules it out.
  assertEquals(zodUnion.discriminated, false);
  assertEquals(zodUnion.toString().startsWith("z.union(["), true);
});

Deno.test("ZodUnion - a readOnly discriminator renders z.union, as the clone leaves it out", () => {
  const zodUnion = pets(
    new OasObject({
      ...OasObject.filler,
      properties: { type: new OasString({ ...OasString.filler, enums: new Present(["cat"]), format: nothing, readOnly: true }) },
      required: ["type"],
      additionalProperties: undefined,
    }),
  );

  assertEquals(zodUnion.discriminated, false);
});
