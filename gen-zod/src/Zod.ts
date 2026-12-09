import { ZodString } from "./ZodString.ts";
import { ZodArray } from "./ZodArray.ts";
import { ZodRef } from "./ZodRef.ts";
import { ZodObject } from "./ZodObject.ts";
import { ZodUnion } from "./ZodUnion.ts";
import { ZodIntersection } from "./ZodIntersection.ts";
import type { GenerateContextType } from '@skmtc/core/generate'
import { Maybe, Nothing, nothing } from '@skmtc/core/Nothing'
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
    ?.applyDefaults ?? false;

/**
 * The schema's `default`, wherever the engine keeps it: `default` on the
 * scalar and object nodes and on a ref, `defaultValue` on arrays. A ref
 * gives the `default` next to it as a plain value or `undefined`, and a
 * custom value has none. The same lift as gen-effect-schema's
 * `toDefaultValue`. The setting is read only for a node that has a default.
 */
const toDefaultValue = (context: GenerateContextType, schema: SchemaType): Maybe<unknown> => {
  // A schema gives each as a `Maybe`, and a ref gives its sibling `default`
  // as a plain value or `undefined`: `Maybe.fromUndefined` takes either. A
  // custom value has no such field.
  const beside = Maybe.fromUndefined(
    "default" in schema
      ? schema.default
      : "defaultValue" in schema
      ? schema.defaultValue
      : undefined,
  );

  // A ref with no `default` next to it has the default of its target. The
  // parser moves the `default` of an inline schema to the component that
  // it makes, and `.optional()` around a model with a default gives a type
  // that can be `undefined`.
  const value = schema.isRef() && Nothing.is(beside)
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
 * router-level wrapper. The originating node is passed to every snippet,
 * including the ones that otherwise receive only decomposed parts
 * (`items` / `members` / `ref`) or nothing (`void` / `unknown`).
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
    required,
    // description: 'description' in schema ? schema.description : undefined,
    nullable: "nullable" in schema ? schema.nullable : undefined,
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
        schema,
        // A string reads the same from text as from JSON, so a model that
        // is a string has no twin.
        coerce: coerce && context.resolveSchemaRefOnce(schema).type !== "string",
      });
    case "array":
      return new ZodArray({
        context,
        destinationPath,
        modifiers,
        items: schema.items,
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
        // An object with no properties and no `additionalProperties` key
        // constrains nothing: core makes one from a parent's `type: object`
        // beside a `oneOf` whose member closes a `$ref` cycle. Rendered, it is
        // a needless `z.object({}).and(…)`, so it is left out. A closed empty
        // object (`additionalProperties: false`) constrains, so it stays. The
        // same rule as gen-typescript's router.
        members: schema.members.filter(
          (member) =>
            !(
              member.type === "object" &&
              Object.keys(member.properties).length === 0 &&
              member.additionalProperties === undefined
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
