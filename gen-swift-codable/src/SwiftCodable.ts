import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaToValueFn, SchemaType } from '@skmtc/core/TypeSystem'
import { swiftCodableEntry } from './mod.ts'
import { SwiftCodableArray } from './SwiftCodableArray.ts'
import { SwiftCodableDeclaredObject, SwiftCodableObject } from './SwiftCodableObject.ts'
import { SwiftCodableDeclaredRef, SwiftCodableRef } from './SwiftCodableRef.ts'
import { SwiftCodableDeclaredString, SwiftCodableString } from './SwiftCodableString.ts'
import { SwiftCodableUnion } from './SwiftCodableUnion.ts'
import {
  SwiftCodableBoolean,
  SwiftCodableInteger,
  SwiftCodableNumber,
  SwiftCodableUnknown,
  SwiftCodableVoid,
} from './SwiftCodableScalars.ts'

/**
 * Where a schema renders. Swift writes three schemas in two ways:
 *
 * - An object with properties is the body of a struct where it is
 *   declared, and the name of that struct where a type is written.
 * - A string with an enum is the body of an enum where it is declared,
 *   and `String` where a type is written.
 * - A `$ref` is the name of its target where it is declared. Where a
 *   type is written and the value is `stored` in a property, a model of
 *   its own cycle is held through `Indirect`.
 */
type Position = { declares: true } | { stored: boolean }

/**
 * The router for one position. It is the one place where the type of a
 * schema chooses its producer.
 */
const toSwiftCodableValue = (position: Position): SchemaToValueFn =>
(
  { schema: schemaNode, destinationPath, required, context },
) => {
  // TypeScript does not narrow a type parameter by discriminant, so the
  // schema is widened to the union that the switch narrows.
  const schema: SchemaType = schemaNode

  const modifiers: Modifiers = {
    required,
    nullable: 'nullable' in schema ? schema.nullable : undefined,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: swiftCodableEntry.id })

  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref':
      return 'declares' in position
        ? new SwiftCodableDeclaredRef({ context, destinationPath, ref: schema, modifiers })
        : new SwiftCodableRef({
          context,
          destinationPath,
          ref: schema,
          modifiers,
          stored: position.stored,
        })
    case 'array':
      return new SwiftCodableArray({
        context,
        destinationPath,
        modifiers,
        items: schema.items,
        generatorKey,
        schema,
      })
    case 'object':
      return 'declares' in position
        ? new SwiftCodableDeclaredObject({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
        })
        : new SwiftCodableObject({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
        })
    case 'union':
      return new SwiftCodableUnion({ context, schema, modifiers, generatorKey })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-swift-codable cannot render: Swift has no intersection of types. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return 'declares' in position
        ? new SwiftCodableDeclaredString({
          context,
          stringSchema: schema,
          modifiers,
          destinationPath,
          generatorKey,
        })
        : new SwiftCodableString({
          context,
          stringSchema: schema,
          modifiers,
          destinationPath,
          generatorKey,
        })
    case 'number':
      return new SwiftCodableNumber({ context, schema, modifiers, generatorKey })
    case 'integer':
      return new SwiftCodableInteger({ context, schema, modifiers, generatorKey })
    case 'boolean':
      return new SwiftCodableBoolean({ context, schema, modifiers, generatorKey })
    case 'void':
      return new SwiftCodableVoid({ context, generatorKey })
    case 'unknown':
      return new SwiftCodableUnknown({ context, generatorKey, modifiers, schema })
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
 * The producer of a schema's Swift type, as it is written in an array,
 * a dictionary, a parameter or a result (`String`, `[Pet]`, `Pet?`).
 *
 * It is exported for generators that write types of their own, such as
 * the parameters of a client method.
 */
export const toSwiftCodableType: SchemaToValueFn = toSwiftCodableValue({ stored: false })

/** The router for the type of a property, which a struct stores in place. */
export const toSwiftCodableStored: SchemaToValueFn = toSwiftCodableValue({ stored: true })

/** The router for a schema as the value of the declaration of a model. */
export const toSwiftCodableDeclaration: SchemaToValueFn = toSwiftCodableValue({ declares: true })
