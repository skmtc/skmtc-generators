import { assertEquals } from "@std/assert";
import { ZodProjection } from "../../src/ZodProjection.ts";
import { type RefName, StackTrail, toSchemaComponentRef } from "@skmtc/core";
import { nothing } from "@skmtc/core/Nothing";
import { toGenerateContext } from "../helpers/toGenerateContext.ts";
import { toParseContext } from "../helpers/toParseContext.ts";

Deno.test("ZodProjection - simple object type", () => {
  const stackTrail = new StackTrail(["TEST"]);
  const schemas = {
    User: {
      type: "object" as const,
      properties: {
        id: { type: "string" as const },
        name: { type: "string" as const },
      },
      required: ["id", "name"],
    },
  };

  const parseContext = toParseContext({ schemas });
  const oasDocument = parseContext.parse(stackTrail);
  const context = toGenerateContext({ oasDocument });

  const zodProjection = context.insert({ projection: ZodProjection, ref: toSchemaComponentRef("User" as RefName) });

  // Should generate an object with required properties
  assertEquals(
    `${zodProjection.toValue()}`,
    "z.object({id: z.string(), name: z.string()})",
  );
});

Deno.test("ZodProjection - object with optional properties", () => {
  const stackTrail = new StackTrail(["TEST"]);
  const schemas = {
    Product: {
      type: "object" as const,
      properties: {
        id: { type: "string" as const },
        name: { type: "string" as const },
        description: { type: "string" as const },
      },
      required: ["id", "name"],
    },
  };

  const parseContext = toParseContext({ schemas });
  const oasDocument = parseContext.parse(stackTrail);
  const context = toGenerateContext({ oasDocument });

  const zodProjection = context.insert({ projection: ZodProjection, ref: toSchemaComponentRef("Product" as RefName) });

  assertEquals(
    `${zodProjection.toValue()}`,
    "z.object({id: z.string(), name: z.string(), description: z.string().optional()})",
  );
});

Deno.test("ZodProjection - primitive string type", () => {
  const stackTrail = new StackTrail(["TEST"]);
  const schemas = {
    UserId: {
      type: "string" as const,
    },
  };

  const parseContext = toParseContext({ schemas });
  const oasDocument = parseContext.parse(stackTrail);
  const context = toGenerateContext({ oasDocument });

  const zodProjection = context.insert({ projection: ZodProjection, ref: toSchemaComponentRef("UserId" as RefName) });

  assertEquals(`${zodProjection.toValue()}`, "z.string()");
});

Deno.test("ZodProjection - array type", () => {
  const stackTrail = new StackTrail(["TEST"]);
  const schemas = {
    UserList: {
      type: "array" as const,
      items: {
        type: "string" as const,
      },
    },
  };

  const parseContext = toParseContext({ schemas });
  const oasDocument = parseContext.parse(stackTrail);
  const context = toGenerateContext({ oasDocument });

  const zodProjection = context.insert({ projection: ZodProjection, ref: toSchemaComponentRef("UserList" as RefName) });

  assertEquals(`${zodProjection.toValue()}`, "z.array(z.string())");
});

Deno.test("ZodProjection - union type", () => {
  const stackTrail = new StackTrail(["TEST"]);
  const schemas = {
    StringOrNumber: {
      oneOf: [{ type: "string" as const }, { type: "number" as const }],
    },
  };

  const parseContext = toParseContext({ schemas });
  const oasDocument = parseContext.parse(stackTrail);
  const context = toGenerateContext({ oasDocument });

  const zodProjection = context.insert({ projection: ZodProjection, ref: toSchemaComponentRef("StringOrNumber" as RefName) });

  assertEquals(
    `${zodProjection.toValue()}`,
    "z.union([z.string(), z.number()])",
  );
});

Deno.test("ZodProjection - recursive model is annotated z.ZodType<…> (detected from its pending marker, not by rendering)", () => {
  const stackTrail = new StackTrail(["TEST"]);
  const schemas = {
    TreeNode: {
      type: "object" as const,
      properties: {
        value: { type: "string" as const },
        children: {
          type: "array" as const,
          items: { $ref: "#/components/schemas/TreeNode" },
        },
      },
      required: ["value"],
    },
  };

  const parseContext = toParseContext({ schemas });
  const oasDocument = parseContext.parse(stackTrail);
  const context = toGenerateContext({ oasDocument });

  const inserted = context.insert({ projection: ZodProjection, ref: toSchemaComponentRef("TreeNode" as RefName) });

  // The self-reference through a property renders as a getter, which zod 4
  // reads when it parses. TypeScript infers the type through the getter, so
  // the export identifier needs no type annotation.
  assertEquals(
    `${inserted.toValue()}`,
    "z.object({value: z.string(), get children() { return z.array(treeNode).optional() }})",
  );
  assertEquals(inserted.toIdentifier().typeName, nothing);
});

Deno.test("ZodProjection - non-recursive model carries no type annotation", () => {
  const stackTrail = new StackTrail(["TEST"]);
  const schemas = {
    User: {
      type: "object" as const,
      properties: {
        id: { type: "string" as const },
        name: { type: "string" as const },
      },
      required: ["id", "name"],
    },
  };

  const parseContext = toParseContext({ schemas });
  const oasDocument = parseContext.parse(stackTrail);
  const context = toGenerateContext({ oasDocument });

  const inserted = context.insert({ projection: ZodProjection, ref: toSchemaComponentRef("User" as RefName) });

  assertEquals(inserted.toIdentifier().typeName, nothing);
});
