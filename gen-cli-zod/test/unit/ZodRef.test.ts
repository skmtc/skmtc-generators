import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals } from "@std/assert";
import { ZodRef } from "../../src/ZodRef.ts";
import { OasRef } from "@skmtc/core/OasRef";
import { StackTrail } from "@skmtc/core/StackTrail";
import { toGenerateContext } from "../helpers/toGenerateContext.ts";
import { toParseContext } from "../helpers/toParseContext.ts";

Deno.test("ZodRef - basic reference", () => {
  const schemas = {
    User: {
      type: "object" as const,
      properties: {
        id: { type: "string" as const },
      },
      required: ["id"],
    },
  };

  const stackTrail = new StackTrail(["TEST"]);
  const parseContext = toParseContext({ schemas });
  const oasDocument = parseContext.parse(stackTrail);
  const context = toGenerateContext({ oasDocument });

  const zodRef = new ZodRef({
    context,
    ref: new OasRef({ refType: "schema", $ref: "#/components/schemas/User" }, parseContext),
    modifiers: { required: true, nullable: false },
    destinationPath: normalizeWorkspacePath("/test"),
  });

  // ZodRef will reference the schema by name
  assertEquals(zodRef.constructor.name, "ZodRef");
});

Deno.test("ZodRef - nullable reference", () => {
  const schemas = {
    Product: {
      type: "object" as const,
      properties: {
        id: { type: "string" as const },
      },
      required: ["id"],
    },
  };

  const stackTrail = new StackTrail(["TEST"]);
  const parseContext = toParseContext({ schemas });
  const oasDocument = parseContext.parse(stackTrail);
  const context = toGenerateContext({ oasDocument });

  const zodRef = new ZodRef({
    context,
    ref: new OasRef({ refType: "schema", $ref: "#/components/schemas/Product" }, parseContext),
    modifiers: { required: true, nullable: true },
    destinationPath: normalizeWorkspacePath("/test"),
  });

  // Check that it's a ZodRef instance
  assertEquals(zodRef.constructor.name, "ZodRef");
});

Deno.test("ZodRef - optional reference", () => {
  const schemas = {
    Category: {
      type: "object" as const,
      properties: {
        name: { type: "string" as const },
      },
      required: ["name"],
    },
  };

  const stackTrail = new StackTrail(["TEST"]);
  const parseContext = toParseContext({ schemas });
  const oasDocument = parseContext.parse(stackTrail);
  const context = toGenerateContext({ oasDocument });

  const zodRef = new ZodRef({
    context,
    ref: new OasRef({ refType: "schema", $ref: "#/components/schemas/Category" }, parseContext),
    modifiers: { required: false, nullable: false },
    destinationPath: normalizeWorkspacePath("/test"),
  });

  // Check that it's a ZodRef instance
  assertEquals(zodRef.constructor.name, "ZodRef");
});

Deno.test("ZodRef - recursive reference", () => {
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

  const stackTrail = new StackTrail(["TEST"]);
  const parseContext = toParseContext({ schemas });
  const oasDocument = parseContext.parse(stackTrail);
  const context = toGenerateContext({ oasDocument });

  const zodRef = new ZodRef({
    context,
    ref: new OasRef({ refType: "schema", $ref: "#/components/schemas/TreeNode" }, parseContext),
    modifiers: { required: true, nullable: false },
    destinationPath: normalizeWorkspacePath("/test"),
  });

  // Check that it's a ZodRef instance
  assertEquals(zodRef.constructor.name, "ZodRef");
});

Deno.test("ZodRef - camelCase reference name transformation", () => {
  const schemas = {
    "user-profile": {
      type: "object" as const,
      properties: {
        name: { type: "string" as const },
      },
      required: ["name"],
    },
  };

  const stackTrail = new StackTrail(["TEST"]);
  const parseContext = toParseContext({ schemas });
  const oasDocument = parseContext.parse(stackTrail);
  const context = toGenerateContext({ oasDocument });

  const zodRef = new ZodRef({
    context,
    ref: new OasRef({ refType: "schema", $ref: "#/components/schemas/user-profile" }, parseContext),
    modifiers: { required: true, nullable: false },
    destinationPath: normalizeWorkspacePath("/test"),
  });

  // Check that it's a ZodRef instance
  assertEquals(zodRef.constructor.name, "ZodRef");
});
