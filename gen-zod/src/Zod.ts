import { ZodString } from "./ZodString.ts";
import { ZodArray } from "./ZodArray.ts";
import { ZodRef } from "./ZodRef.ts";
import { ZodObject } from "./ZodObject.ts";
import { ZodUnion } from "./ZodUnion.ts";
import { ZodIntersection } from "./ZodIntersection.ts";
import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { SchemaType, TypeSystemArgs, TypeSystemOutput } from '@skmtc/core/TypeSystem'
import type { ZodModifiers } from "./applyModifiers.ts";
import { generatorSchema } from "./enrichments.ts";
import * as v from 'valibot'
import { ZodNumber } from "./ZodNumber.ts";
import { ZodInteger } from "./ZodInteger.ts";
import { ZodBoolean } from "./ZodBoolean.ts";
import { ZodVoid } from "./ZodVoid.ts";
import { ZodUnknown } from "./ZodUnknown.ts";
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import denoJson from "../deno.json" with { type: "json" };

/**
 * Whether this project renders defaults: `applyDefaults` in the generator
 * scope, read off the context so that it reaches a value a dependent
 * generator builds with `toZodValue` too. The same read as
 * gen-effect-schema's `rendersDefaults`.
 */
const appliesDefaults = (context: GenerateContextType): boolean =>
  v.parse(generatorSchema, context.readEnrichment([denoJson.name, "_generator"]))
    .map(({ applyDefaults }) => applyDefaults)
    .valueOr(false);

/**
 * The schema's `default`, wherever the engine keeps it: `default` on the
 * scalar and object nodes and on a ref (the one next to it), `defaultValue` on
 * arrays. A custom value has none. The same lift as gen-effect-schema's
 * `toDefaultValue`. The setting is read only for a node that has a default.
 */
const toDefaultValue = (context: GenerateContextType, schema: SchemaType): Maybe<unknown> => {
  if (schema.isRef()) {
    // Throws when the refs form a loop, which the walk below would not leave.
    schema.resolve();
  }

  const own: Maybe<unknown> = "default" in schema ? schema.default : nothing;
  const beside: Maybe<unknown> = "defaultValue" in schema ? schema.defaultValue : own;

  // A ref with no `default` next to it has the default of its target. The
  // parser moves the `default` of an inline schema to the component that
  // it makes, and `.optional()` around a model with a default gives a type
  // that can be `undefined`.
  const value = schema.isRef() && beside.isNothing()
    ? toDefaultValue(context, context.resolveSchemaRefOnce(schema))
    : beside;

  return value.map((value) => (appliesDefaults(context) ? value : nothing));
};

/**
 * Core's `SchemaToValueFn`, with `coerce`.
 *
 * `coerce` is for a value that arrives as text: a query, path, header or
 * cookie parameter, or a field of a URL-encoded form. With it a number is
 * read from its text (`z.coerce.number()`), a boolean from `true` or `false`
 * (`z.stringbool()`), and an array from one value as well as from several.
 * It passes down the tree. A `$ref` is then a reference to the twin of its
 * model that reads text (ZodRef).
 */
export type ToZodValue = <Schema extends SchemaType>(
  args: TypeSystemArgs<Schema> & { coerce?: boolean },
) => TypeSystemOutput<Schema["type"]>;

/**
 * Maps a parsed schema node to its Zod snippet. Fine-grained attribution
 * is captured via each snippet's super call, which snapshots the schema's
 * `stackTrail` (`stackTrail: schema.stackTrail.clone()`) — no
 * router-level wrapper. The originating node is passed to every snippet
 * except `void`, which is not part of the `OasSchema` union.
 */
export const toZodValue: ToZodValue = ({
  schema: schemaNode,
  destinationPath,
  required,
  context,
  coerce = false,
}) => {
  // `schemaNode` arrives typed as the generic `Schema` parameter, and TypeScript
  // does not narrow a type parameter by discriminant. Widening it to the
  // `SchemaType` union lets the switch below narrow each case on its own —
  // generator code narrows, it does not assert.
  const schema: SchemaType = schemaNode;

  const modifiers: ZodModifiers = {
    // `undefined` is a caller that does not say it: the value can be absent.
    required,
    nullable: "nullable" in schema && schema.nullable,
    defaultValue: toDefaultValue(context, schema),
  };

  const generatorKey = toGeneratorOnlyKey({ generatorId: denoJson.name });

  switch (schema.type) {
    case "custom":
      return schema;
    case "ref":
      return new ZodRef({
        context,
        destinationPath,
        ref: schema,
        modifiers,
        // A string reads the same from text as from JSON, so a model that
        // is a string has no twin.
        coerce: coerce && context.resolveSchemaRefOnce(schema).type !== "string",
      });
    case "array":
      return new ZodArray({
        context,
        destinationPath,
        modifiers,
        generatorKey,
        schema,
        coerce,
      });
    case "object":
      return new ZodObject({
        context,
        destinationPath,
        objectSchema: schema,
        modifiers,
        generatorKey,
        coerce,
      });
    case "union":
      return new ZodUnion({
        context,
        destinationPath,
        modifiers,
        generatorKey,
        schema,
        coerce,
      });
    case "intersection":
      return new ZodIntersection({
        context,
        destinationPath,
        modifiers,
        generatorKey,
        schema,
        coerce,
        // An object with no properties and no schema for other keys says
        // nothing about the value: core makes one from a parent's
        // `type: object` beside a `oneOf` whose member closes a `$ref` cycle.
        // Rendered, it is a needless `z.object({}).and(…)`, so it is left out.
        // The same rule as gen-typescript's router.
        members: schema.members.filter(
          (member) =>
            !(
              member.type === "object" &&
              Object.keys(member.properties).length === 0 &&
              member.additionalProperties.isNothing()
            ),
        ),
      });
    case "number":
      return new ZodNumber({
        context,
        modifiers,
        schema,
        destinationPath,
        generatorKey,
        coerce,
      });
    case "integer":
      return new ZodInteger({
        context,
        schema,
        modifiers,
        destinationPath,
        generatorKey,
        coerce,
      });
    case "boolean":
      return new ZodBoolean({
        context,
        modifiers,
        schema,
        destinationPath,
        generatorKey,
        coerce,
      });
    case "void":
      return new ZodVoid({ context, destinationPath, generatorKey });
    case "string":
      return new ZodString({
        context,
        stringSchema: schema,
        modifiers,
        destinationPath,
        generatorKey,
      });
    case "unknown":
      return new ZodUnknown({ context, destinationPath, generatorKey, schema, modifiers });
    default: {
      // Exhaustiveness check - if SchemaType is properly defined, this should never happen
      const _exhaustive: never = schema;
      throw new Error(`Unhandled schema type: ${Reflect.get(_exhaustive, "type")}`);
    }
  }
};
