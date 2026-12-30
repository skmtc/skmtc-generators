/**
 * The schema-type router: every schema node dispatches to exactly one
 * snippet class. Every branch returns a snippet OBJECT — text exists only
 * inside toString() bodies. Fine-grained attribution is captured via each
 * snippet's super call (`stackTrail: schema.stackTrail.clone()`).
 *
 * Every value this router produces is a Kotlin TYPE EXPRESSION (`String`,
 * `List<OrderItem>`, `Address?`). The declaration shells — a data class's
 * parameter list, an enum class's entries — are built by
 * `KotlinProjection` from the shape dispatch, because only a top-level
 * model has a name to hang them on.
 */
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaToValueFn, SchemaType } from '@skmtc/core/TypeSystem'
import denoJson from '../deno.json' with { type: 'json' }
import { KotlinArray } from './KotlinArray.ts'
import { KotlinObject } from './KotlinObject.ts'
import { KotlinRef } from './KotlinRef.ts'
import { KotlinString } from './KotlinString.ts'
import { KotlinUnion } from './KotlinUnion.ts'
import {
  KotlinBoolean,
  KotlinInteger,
  KotlinNumber,
  KotlinUnknown,
  KotlinVoid,
} from './KotlinScalars.ts'

export const toKotlinValue: SchemaToValueFn = (
  { schema: schemaNode, destinationPath, required, context },
) => {
  // `schemaNode` arrives typed as the generic `Schema` parameter, and
  // TypeScript does not narrow a type parameter by discriminant. Widening
  // it to the `SchemaType` union lets the switch below narrow each case on
  // its own — generator code narrows, it does not assert.
  const schema: SchemaType = schemaNode

  const modifiers: Modifiers = {
    // `undefined` is a caller that does not say it: the value can be absent.
    required,
    nullable: 'nullable' in schema ? schema.nullable : false,
  }

  const generatorKey = toGeneratorOnlyKey({
    generatorId: denoJson.name,
  })

  switch (schema.type) {
    // Custom values pass through untouched — they are already Stringable.
    case 'custom':
      return schema
    case 'ref':
      return new KotlinRef({
        context,
        destinationPath,
        ref: schema,
        modifiers,
        schema,
      })
    case 'array':
      return new KotlinArray({
        context,
        destinationPath,
        modifiers,
        items: schema.items,
        generatorKey,
        schema,
      })
    case 'object':
      return new KotlinObject({
        context,
        destinationPath,
        objectSchema: schema,
        modifiers,
        generatorKey,
      })
    case 'union':
      return new KotlinUnion({
        context,
        destinationPath,
        members: schema.members,
        discriminator: schema.discriminator,
        modifiers,
        generatorKey,
        schema,
      })
    // Kotlin has no intersection type. To write one data class, a
    // generator would merge the members, which is the parser's work.
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-kotlin-jackson cannot render: Kotlin has no intersection type. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return new KotlinString({
        context,
        stringSchema: schema,
        modifiers,
        destinationPath,
        generatorKey,
      })
    case 'number':
      return new KotlinNumber({
        context,
        schema,
        modifiers,
        destinationPath,
        generatorKey,
      })
    case 'integer':
      return new KotlinInteger({
        context,
        schema,
        modifiers,
        destinationPath,
        generatorKey,
      })
    case 'boolean':
      return new KotlinBoolean({
        context,
        schema,
        modifiers,
        destinationPath,
        generatorKey,
      })
    case 'void':
      return new KotlinVoid({ context, destinationPath, generatorKey })
    case 'unknown':
      return new KotlinUnknown({
        context,
        destinationPath,
        generatorKey,
        modifiers,
        schema,
      })
    default: {
      const _exhaustive: never = schema
      throw new Error(`Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`)
    }
  }
}
