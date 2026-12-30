import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { fillers } from '@skmtc/core/testing'
import { assertEquals } from "@std/assert";
import { ZodUnion } from "../../src/ZodUnion.ts";
import { OasBoolean } from "@skmtc/core/OasBoolean";
import { OasNumber } from "@skmtc/core/OasNumber";
import { OasString } from "@skmtc/core/OasString";
import { OasUnion } from "@skmtc/core/OasUnion";
import { StackTrail } from "@skmtc/core/StackTrail";
import { nothing } from "@skmtc/core/Nothing";
import { toGeneratorOnlyKey } from "@skmtc/core/GeneratorKeys";
import type { OpenAPIV3 } from "openapi-types";
import { toGenerateContext } from "../helpers/toGenerateContext.ts";
import { toParseContext } from "../helpers/toParseContext.ts";

Deno.test("ZodUnion - simple union with two types", () => {
  const zodUnion = new ZodUnion({
    context: toGenerateContext(),
    union: new OasUnion({
      ...fillers.OasUnion,
      members: [
      new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
      new OasNumber(fillers.OasNumber),
    ],
      discriminator: nothing }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(zodUnion.toString(), "z.union([z.string(), z.number()])");
});

Deno.test("ZodUnion - union with three types", () => {
  const zodUnion = new ZodUnion({
    context: toGenerateContext(),
    union: new OasUnion({
      ...fillers.OasUnion,
      members: [
      new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
      new OasNumber(fillers.OasNumber),
      new OasBoolean(fillers.OasBoolean),
    ],
      discriminator: nothing }),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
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
      ...fillers.OasUnion,
      members: [
      new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
      new OasNumber(fillers.OasNumber),
    ],
      discriminator: nothing }),
    modifiers: { required: true, nullable: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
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
      ...fillers.OasUnion,
      members: [
      new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
      new OasNumber(fillers.OasNumber),
    ],
      discriminator: nothing }),
    modifiers: { required: false, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

  assertEquals(
    zodUnion.toString(),
    "z.union([z.string(), z.number()]).optional()",
  );
});

type PetArgs = {
  kind: string;
  /** The schema of the discriminator property; a one-value enum of `kind` when left out. */
  type?: OpenAPIV3.SchemaObject;
  additionalProperties?: OpenAPIV3.SchemaObject;
};

const toPet = ({ kind, type, additionalProperties }: PetArgs): OpenAPIV3.SchemaObject => ({
  type: "object",
  properties: {
    type: type ?? { type: "string", enum: [kind] },
    [kind]: { type: "boolean" },
  },
  required: ["type", kind],
  additionalProperties,
});

// The parser makes each object member of a union a component, so a union
// that discriminates reaches the generator with a `$ref` for each member.
// `pets` are the components; `Pet` is the union of them.
const toPetUnion = (pets: Record<string, OpenAPIV3.SchemaObject>) => {
  const stackTrail = new StackTrail(["TEST"]);
  const oasDocument = toParseContext({
    schemas: {
      ...pets,
      Pet: {
        oneOf: Object.keys(pets).map((name) => ({ $ref: `#/components/schemas/${name}` })),
        discriminator: { propertyName: "type" },
      },
    },
  }).parse(stackTrail);

  const [, pet] = Object.entries(oasDocument.value.components.schemas)
    .find(([name]) => name === "Pet") ?? [];

  if (pet?.type !== "union") {
    throw new Error("Pet is not a union");
  }

  return new ZodUnion({
    context: toGenerateContext({ oasDocument }),
    union: pet,
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-cli-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });
};

Deno.test("ZodUnion - union with discriminator", () => {
  assertEquals(
    toPetUnion({ Cat: toPet({ kind: "cat" }), Dog: toPet({ kind: "dog" }) }).toString(),
    'z.discriminatedUnion("type", [cat, dog])',
  );
});

Deno.test("ZodUnion - a member with additionalProperties renders z.union, as zod cannot discriminate an intersection", () => {
  const zodUnion = toPetUnion({
    Cat: toPet({ kind: "cat", additionalProperties: { type: "string" } }),
    Dog: toPet({ kind: "dog" }),
  });

  // The trap: core's isDiscriminable says yes; only the clone's render rules it out.
  assertEquals(zodUnion.discriminated, false);
  assertEquals(zodUnion.toString(), "z.union([cat, dog])");
});

Deno.test("ZodUnion - a readOnly discriminator renders z.union, as the clone leaves it out", () => {
  const zodUnion = toPetUnion({
    Cat: toPet({ kind: "cat", type: { type: "string", enum: ["cat"], readOnly: true } }),
    Dog: toPet({ kind: "dog" }),
  });

  assertEquals(zodUnion.discriminated, false);
});
