import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaToValueFn, SchemaType } from '@skmtc/core/TypeSystem'
import { rsSerdeEntry } from './mod.ts'
import { RsSerdeArray } from './RsSerdeArray.ts'
import { RsSerdeDeclaredObject, RsSerdeObject } from './RsSerdeObject.ts'
import { RsSerdeDeclaredRef, RsSerdeRef } from './RsSerdeRef.ts'
import { RsSerdeDeclaredString, RsSerdeString } from './RsSerdeString.ts'
import { RsSerdeDeclaredUnion } from './RsSerdeUnion.ts'
import {
  RsSerdeBoolean,
  RsSerdeInteger,
  RsSerdeNumber,
  RsSerdeUnknown,
  RsSerdeVoid,
} from './RsSerdeScalars.ts'

/**
 * Where a schema renders. Rust writes some schemas in more than one way:
 *
 * - An object with properties, a `oneOf` and an `anyOf` are the body of
 *   a struct or an enum where they are declared. Rust can only name a
 *   struct or an enum where a type is written. The parser makes each of
 *   them a component, so such a position has a `$ref`.
 * - An object with no properties is a `HashMap` in both positions.
 * - A string with an `enum` is the body of an enum where it is declared.
 *   An enum of two values or more is a component, so a position where a
 *   type is written has a `$ref`. An enum of one value stays there: the
 *   file declares its enum, and the position has the name.
 * - A `$ref` is the name of its target where it is declared. Where a type
 *   is written, it is a `Box` inside a cycle, unless it is an `element`:
 *   an item of a `Vec` or a value of a `HashMap`, which is on the heap.
 */
type Position = 'declaration' | 'type' | 'element'

/**
 * The router for one position. It is the one place where the type of a
 * schema chooses its producer.
 */
const toRsSerdeValue = (position: Position): SchemaToValueFn =>
(
  { schema: schemaNode, destinationPath, required, context },
) => {
  // TypeScript does not narrow a type parameter by discriminant, so the
  // schema is widened to the union that the switch narrows.
  const schema: SchemaType = schemaNode

  const declares = position === 'declaration'

  // The declared type is never an `Option`: `null` is a fact of where it
  // is used.
  const modifiers: Modifiers = {
    required,
    nullable: !declares && 'nullable' in schema ? schema.nullable : undefined,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: rsSerdeEntry.id })

  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref':
      return declares
        ? new RsSerdeDeclaredRef({ context, destinationPath, ref: schema, modifiers })
        : new RsSerdeRef({
          context,
          destinationPath,
          ref: schema,
          modifiers,
          onHeap: position === 'element',
        })
    case 'array':
      return new RsSerdeArray({
        context,
        destinationPath,
        modifiers,
        items: schema.items,
        generatorKey,
        schema,
      })
    case 'object':
      return declares
        ? new RsSerdeDeclaredObject({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
        })
        : new RsSerdeObject({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
        })
    case 'union':
      if (!declares) {
        throw new Error(
          `${schema.stackTrail.toSchemaPointer()} is a union where a type is written, which gen-rust-serde cannot render: Rust can only name an enum there. The parser makes each union of the document a component, so such a position has a $ref.`,
        )
      }

      return new RsSerdeDeclaredUnion({
        context,
        destinationPath,
        unionSchema: schema,
        modifiers,
        generatorKey,
      })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-rust-serde cannot render: Rust has no intersection of types. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return declares
        ? new RsSerdeDeclaredString({
          context,
          stringSchema: schema,
          modifiers,
          destinationPath,
          generatorKey,
        })
        : new RsSerdeString({
          context,
          stringSchema: schema,
          modifiers,
          destinationPath,
          generatorKey,
        })
    case 'number':
      return new RsSerdeNumber({ context, schema, modifiers, generatorKey })
    case 'integer':
      return new RsSerdeInteger({ context, schema, modifiers, generatorKey })
    case 'boolean':
      return new RsSerdeBoolean({ context, schema, modifiers, generatorKey })
    case 'void':
      return new RsSerdeVoid({ context, generatorKey })
    case 'unknown':
      return new RsSerdeUnknown({ context, generatorKey, modifiers, schema })
    // A variant that core adds fails to compile here until it has a case.
    default: {
      const _exhaustive: never = schema
      throw new Error(
        `Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`,
      )
    }
  }
}

/**
 * The producer of a schema's Rust type, as it is written in a field or a
 * variant (`String`, `Vec<Pet>`, `Option<Box<Pet>>`).
 *
 * It is exported for generators that write types of their own, such as
 * the parameters of a client method.
 */
export const toRsSerdeType: SchemaToValueFn = toRsSerdeValue('type')

/** The router for an item of a `Vec` or a value of a `HashMap`. */
export const toRsSerdeElement: SchemaToValueFn = toRsSerdeValue('element')

/** The router for a schema as the value of a model's own declaration. */
export const toRsSerdeDeclaration: SchemaToValueFn = toRsSerdeValue('declaration')
