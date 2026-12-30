import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from "@std/assert";
import { ZodUnion } from "../../src/ZodUnion.ts";
import { OasBoolean } from "@skmtc/core/OasBoolean";
import { OasNumber } from "@skmtc/core/OasNumber";
import { OasString } from "@skmtc/core/OasString";
import { OasUnion } from "@skmtc/core/OasUnion";
import type { Modifiers } from "@skmtc/core/Modifiers";
import type { OasFlatSchema } from "@skmtc/core/OasSchema";
import type { OasRef } from "@skmtc/core/OasRef";
import { StackTrail } from "@skmtc/core/StackTrail";
import type { OpenAPIV3 } from "openapi-types";
import { toGenerateContext } from "../helpers/toGenerateContext.ts";
import { toParseContext } from "../helpers/toParseContext.ts";
import { toGeneratorOnlyKey } from "@skmtc/core/GeneratorKeys";
import { nothing } from "@skmtc/core/Nothing";
import { fillers } from '@skmtc/core/testing'

const toZodUnion = ({
  members,
  modifiers = { required: true, nullable: false },
}: {
  members: (OasFlatSchema | OasRef<"schema">)[];
  modifiers?: Modifiers;
}) =>
  new ZodUnion({
    context: toGenerateContext(),
    schema: new OasUnion({ ...fillers.OasUnion, members }),
    modifiers,
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });

Deno.test("ZodUnion - simple union with two types", () => {
  const zodUnion = toZodUnion({
    members: [
      new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
      new OasNumber(fillers.OasNumber),
    ],
  });

  assertEquals(zodUnion.toString(), "z.union([z.string(), z.number()])");
});

Deno.test("ZodUnion - union with three types", () => {
  const zodUnion = toZodUnion({
    members: [
      new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
      new OasNumber(fillers.OasNumber),
      new OasBoolean(fillers.OasBoolean),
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
      new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
      new OasNumber(fillers.OasNumber),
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
      new OasString({ ...fillers.OasString, enums: nothing, format: nothing }),
      new OasNumber(fillers.OasNumber),
    ],
    modifiers: { required: false, nullable: false },
  });

  assertEquals(
    zodUnion.toString(),
    "z.union([z.string(), z.number()]).optional()",
  );
});

const toPet = (
  { kind, nullable, kindEnums, required }: {
    kind: string;
    nullable?: boolean;
    kindEnums?: string[];
    required?: string[];
  },
): OpenAPIV3.SchemaObject => ({
  type: "object",
  nullable,
  properties: {
    type: { type: "string", enum: kindEnums ?? [kind] },
    [kind]: { type: "boolean" },
  },
  required: required ?? ["type", kind],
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
    schema: pet,
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    destinationPath: normalizeWorkspacePath("/test"),
  });
};

Deno.test("ZodUnion - union with discriminator", () => {
  assertEquals(
    toPetUnion({ Cat: toPet({ kind: "cat" }), Dog: toPet({ kind: "dog" }) }).toString(),
    "z.discriminatedUnion('type', [cat, dog])",
  );
});

// zod 4 types z.discriminatedUnion's options as objects: `.nullable()` on
// one fails to type-check (TS2322, Cloudflare's `pages_env_vars`).
Deno.test("ZodUnion - a discriminator with a nullable member renders z.union", () => {
  assertEquals(
    toPetUnion({ Cat: toPet({ kind: "cat", nullable: true }), Dog: toPet({ kind: "dog" }) })
      .toString(),
    "z.union([cat, dog])",
  );
});

// zod 4 reads each option's literal values for the key when it first
// parses, and throws "Invalid discriminated union option" when one has none
// (seven of Cloudflare's discriminated unions).
Deno.test("ZodUnion - a discriminator whose property holds no literal renders z.union", () => {
  const plain: OpenAPIV3.SchemaObject = {
    type: "object",
    properties: { type: { type: "string" } },
    required: ["type"],
  };

  assertEquals(
    toPetUnion({ Plain: plain, Dog: toPet({ kind: "dog" }) }).toString(),
    "z.union([plain, dog])",
  );
});

// zod 4 throws "Duplicate discriminator value" at the first parse.
Deno.test("ZodUnion - a discriminator value two members allow renders z.union", () => {
  assertEquals(
    toPetUnion({ Cat: toPet({ kind: "cat" }), Kitten: toPet({ kind: "kitten", kindEnums: ["cat"] }) })
      .toString(),
    "z.union([cat, kitten])",
  );
});

Deno.test("ZodUnion - a member that does not require the discriminator renders z.union", () => {
  assertEquals(
    toPetUnion({ Cat: toPet({ kind: "cat", required: ["cat"] }), Dog: toPet({ kind: "dog" }) })
      .toString(),
    "z.union([cat, dog])",
  );
});

// zod 4 takes the `.catchall` form as an option.
Deno.test("ZodUnion - a discriminator with a member holding a record stays discriminated", () => {
  const withRecord: OpenAPIV3.SchemaObject = {
    type: "object",
    properties: { type: { type: "string", enum: ["bag"] } },
    required: ["type"],
    additionalProperties: { type: "string" },
  };

  assertEquals(
    toPetUnion({ Bag: withRecord, Dog: toPet({ kind: "dog" }) }).toString(),
    "z.discriminatedUnion('type', [bag, dog])",
  );
});

Deno.test("ZodUnion - a discriminator over enums of several values stays discriminated", () => {
  assertEquals(
    toPetUnion({ Cat: toPet({ kind: "cat", kindEnums: ["cat", "kitten"] }), Dog: toPet({ kind: "dog" }) })
      .toString(),
    "z.discriminatedUnion('type', [cat, dog])",
  );
});
