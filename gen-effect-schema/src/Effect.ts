/**
 * The schema-type router: every schema node dispatches to exactly one
 * snippet class. Every branch returns a snippet OBJECT — text exists
 * only inside toString() bodies. Fine-grained attribution is captured
 * via each snippet's super call (`stackTrail: schema.stackTrail.clone()`).
 */
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { SchemaToValueFn, SchemaType } from '@skmtc/core/TypeSystem'
import denoJson from '../deno.json' with { type: 'json' }
import type { EffectModifiers } from './modifiers.ts'
import { generatorSchema } from './enrichments.ts'
import * as v from 'valibot'
import { EffectArray } from './EffectArray.ts'
import { EffectObject } from './EffectObject.ts'
import { EffectRef } from './EffectRef.ts'
import { EffectString } from './EffectString.ts'
import { EffectUnion } from './EffectUnion.ts'
import {
  EffectBoolean,
  EffectInteger,
  EffectNumber,
  EffectUnknown,
  EffectVoid,
} from './EffectScalars.ts'

/**
 * The framework's args plus `coerce`, the query-string mode: a number or
 * boolean leaf decodes from the string a URL carries, and an array from a
 * lone value. Recursive sites call `toEffectValueImpl` to thread it down;
 * the framework, which knows only `SchemaToValueFn`, calls `toEffectValue`,
 * where it is off.
 */
export type ToEffectValueImplArgs = Parameters<SchemaToValueFn>[0] & {
  coerce?: boolean
}

/**
 * Whether this project renders defaults — the generator-scoped flag, read
 * off the context so it reaches a value built by a peer (a route
 * generator's parameter objects) as well as one built by the projection.
 */
const rendersDefaults = (context: GenerateContextType): boolean =>
  v.parse(
    generatorSchema,
    context.readEnrichment([denoJson.name, '_generator']),
  )
    .map(({ defaults }) => defaults)
    .valueOr(false)

/**
 * The schema's `default`, wherever the engine keeps it: `default` on the
 * scalar and object nodes and on a ref (the one next to it), `defaultValue` on
 * arrays. A custom value has none. The same lift as gen-zod's.
 */
const toDefaultValue = (
  context: GenerateContextType,
  schema: SchemaType,
): Maybe<unknown> => {
  if (!rendersDefaults(context)) {
    return nothing
  }

  // A ref with no `default` next to it has the default of its target. The
  // parser moves the `default` of an inline schema to the component that
  // it makes, and `Schema.optional` around a model does not run the
  // default of the model.
  if (schema.isRef()) {
    // Throws when the refs form a loop, which the walk below would not leave.
    schema.resolve()

    return schema.default.isNothing()
      ? toDefaultValue(context, context.resolveSchemaRefOnce(schema))
      : schema.default
  }

  if ('default' in schema) {
    return schema.default
  }

  if ('defaultValue' in schema) {
    return schema.defaultValue
  }

  return nothing
}

export const toEffectValueImpl = (
  {
    schema: schemaNode,
    destinationPath,
    required,
    context,
    coerce = false,
  }: ToEffectValueImplArgs,
) => {
  // `schemaNode` arrives typed as the generic `Schema` parameter, and
  // TypeScript does not narrow a type parameter by discriminant.
  // Widening it to the `SchemaType` union lets the switch below narrow
  // each case on its own.
  const schema: SchemaType = schemaNode

  const modifiers: EffectModifiers = {
    // `undefined` is a caller that does not say it: the value can be absent.
    required,
    nullable: 'nullable' in schema && schema.nullable,
    defaultValue: toDefaultValue(context, schema),
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: denoJson.name })

  // deno-lint-ignore skmtc/single-dispatch -- this is the router: `toEffectValue` is this function with `coerce` off. The rule knows a router by the name `to<X>Value`.
  switch (schema.type) {
    // Custom values pass through untouched — they are already Stringable.
    case 'custom':
      return schema
    case 'ref':
      return new EffectRef({
        context,
        destinationPath,
        ref: schema,
        modifiers,
        coerce,
      })
    case 'array':
      return new EffectArray({
        context,
        destinationPath,
        arraySchema: schema,
        modifiers,
        generatorKey,
        coerce,
      })
    case 'object':
      return new EffectObject({
        context,
        destinationPath,
        objectSchema: schema,
        modifiers,
        generatorKey,
        coerce,
      })
    case 'union':
      return new EffectUnion({
        context,
        destinationPath,
        modifiers,
        generatorKey,
        coerce,
        schema,
      })
    // Effect has no intersection of schemas. To write one struct, a
    // generator would merge the members, which is the parser's work.
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-effect-schema cannot render: Effect has no intersection of schemas. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return new EffectString({
        context,
        stringSchema: schema,
        modifiers,
        destinationPath,
        generatorKey,
      })
    case 'number':
      return new EffectNumber({
        context,
        schema,
        modifiers,
        destinationPath,
        generatorKey,
        coerce,
      })
    case 'integer':
      return new EffectInteger({
        context,
        schema,
        modifiers,
        destinationPath,
        generatorKey,
        coerce,
      })
    case 'boolean':
      return new EffectBoolean({
        context,
        schema,
        modifiers,
        destinationPath,
        generatorKey,
        coerce,
      })
    case 'void':
      return new EffectVoid({ context, destinationPath, generatorKey })
    case 'unknown':
      return new EffectUnknown({
        context,
        destinationPath,
        generatorKey,
        schema,
        modifiers,
      })
    default: {
      const _exhaustive: never = schema
      throw new Error(`Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`)
    }
  }
}

/** The framework entry: the same router, with `coerce` off. */
export const toEffectValue: SchemaToValueFn = (args) => toEffectValueImpl(args)
