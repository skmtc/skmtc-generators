/**
 * An `allOf` that keeps a `$ref` reaches the router as an intersection. It
 * renders each member, joined with `.and(…)`.
 */
import { assertEquals, assertStringIncludes } from "@std/assert";
import { OasIntersection } from "@skmtc/core/OasIntersection";
import { OasObject } from "@skmtc/core/OasObject";
import { toGeneratorOnlyKey } from "@skmtc/core/GeneratorKeys";
import { ZodIntersection } from "../src/ZodIntersection.ts";
import {
  intersectionCycleDocument,
  intersectionDocument,
  keepAllRefs,
  objectOneOfCycleDocument,
  runE2eFixture,
} from "@skmtc/test-support";
import { peers } from "./helpers/peers.ts";
import { zodEntry } from "../src/mod.ts";
import { toZodValue } from "../src/Zod.ts";
import { toGenerateContext } from "./helpers/toGenerateContext.ts";
import { fillers } from '@skmtc/core/testing'

const renderIntersection = (members: OasIntersection["members"]): string =>
  `${
    toZodValue({
      schema: new OasIntersection({ ...fillers.OasIntersection, members }),
      destinationPath: "/test",
      required: true,
      context: toGenerateContext(),
    })
  }`;

// skmtc-generators#151: core keeps a `oneOf` member that closes a cycle as
// the parent's empty object and the ref. The open empty object constrains
// nothing, so it is left out; a closed one stays.
Deno.test("an open empty object beside a oneOf member that closes a cycle is left out", () => {
  const { artifacts } = runE2eFixture({
    peers,
    id: "@skmtc/gen-zod",
    entry: zodEntry,
    document: objectOneOfCycleDocument,
  });

  // The parser keeps a member that `type: object` does not change as its
  // `$ref`, and makes the member that closes the cycle a model of its own.
  assertStringIncludes(
    artifacts["src/types/field.generated.ts"],
    "export const field: z.ZodType<Field> = z.lazy(() => z.union([stringField, fieldOneOfMerged1]));",
  );
  assertStringIncludes(
    artifacts["src/types/fieldOneOfMerged1.generated.ts"],
    "export const fieldOneOfMerged1: z.ZodType<FieldOneOfMerged1> = z.lazy(() => arrayField);",
  );
});

Deno.test("a closed empty object beside a oneOf member that closes a cycle stays", () => {
  const { artifacts } = runE2eFixture({
    peers,
    id: "@skmtc/gen-zod",
    entry: zodEntry,
    document: objectOneOfCycleDocument,
  });

  assertStringIncludes(
    artifacts["src/types/closedFieldOneOfMerged1.generated.ts"],
    "z.object({}).and(closedArrayField)",
  );
});

// A caller outside the router may build the class without `members`: it
// renders every member of the schema, as before #151.
Deno.test("ZodIntersection without members renders each member of the schema", () => {
  const intersection = new ZodIntersection({
    context: toGenerateContext(),
    destinationPath: "/test",
    modifiers: { required: true },
    generatorKey: toGeneratorOnlyKey({ generatorId: "@skmtc/gen-zod" }),
    schema: new OasIntersection({ ...fillers.OasIntersection, members: [new OasObject({ ...fillers.OasObject, properties: {} })] }),
  });

  assertEquals(`${intersection}`, "z.object({})");
});

Deno.test("an intersection with no member left renders z.unknown()", () => {
  assertEquals(renderIntersection([]), "z.unknown()");
  assertEquals(renderIntersection([new OasObject({ ...fillers.OasObject, properties: {} })]), "z.unknown()");
});

Deno.test("a ref and an object render as an intersection of the two", () => {
  const { artifacts } = runE2eFixture({
    peers,
    id: "@skmtc/gen-zod",
    entry: zodEntry,
    document: intersectionDocument,
    system: keepAllRefs,
  });

  assertEquals(
    artifacts["src/types/pet.generated.ts"],
    `import {animal} from '@/types/animal.generated.ts'\nimport {z} from 'zod'\n\nexport const pet = animal.and(z.object({name: z.string().optional()}));\n`,
  );
});

// The trap: zod throws "Invalid discriminated union option" for an
// intersection, when the union first parses. The parsed union says that it
// is not discriminable, so `z.union` renders.
Deno.test("a discriminated union of intersections renders as a plain union", () => {
  const { artifacts } = runE2eFixture({
    peers,
    id: "@skmtc/gen-zod",
    entry: zodEntry,
    document: intersectionDocument,
    system: keepAllRefs,
  });

  assertStringIncludes(
    artifacts["src/types/payment.generated.ts"],
    "export const payment = z.union([card, bank]);",
  );
});

// A model that is an intersection has no property on the way, so the whole
// model is `z.lazy`. The parser makes the `items` of `Node.children` such a
// model, and the property's getter defers the ref to it.
Deno.test("a ref that closes a cycle is deferred inside the intersection", () => {
  const { artifacts } = runE2eFixture({
    peers,
    id: "@skmtc/gen-zod",
    entry: zodEntry,
    document: intersectionCycleDocument,
  });

  assertStringIncludes(
    artifacts["src/types/node.generated.ts"],
    "export const node = z.object({name: z.string(), get children() { return z.array(nodePropertiesChildrenItems) }});",
  );
  assertStringIncludes(
    artifacts["src/types/nodePropertiesChildrenItems.generated.ts"],
    "export const nodePropertiesChildrenItems: z.ZodType<NodePropertiesChildrenItems> = z.lazy(() => node.and(z.object({extra: z.string().optional()})));",
  );
  assertStringIncludes(
    artifacts["src/types/closed.generated.ts"],
    "export const closed: z.ZodType<Closed> = z.lazy(() => base.and(z.object({b: z.string().optional()})));",
  );
});
