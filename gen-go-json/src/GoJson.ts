import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaToValueFn, SchemaType } from '@skmtc/core/TypeSystem'
import { goJsonEntry } from './mod.ts'
import { GoJsonArray } from './GoJsonArray.ts'
import { GoJsonDeclaredObject, GoJsonObject } from './GoJsonObject.ts'
import { GoJsonDeclaredRef, GoJsonRef } from './GoJsonRef.ts'
import { GoJsonDeclaredString, GoJsonString } from './GoJsonString.ts'
import { GoJsonUnion } from './GoJsonUnion.ts'
import {
  GoJsonBoolean,
  GoJsonInteger,
  GoJsonNumber,
  GoJsonUnknown,
  GoJsonVoid,
} from './GoJsonScalars.ts'

/**
 * Where a schema renders, and the name of the type that a declaration
 * declares. Go writes three schemas in two ways:
 *
 * - A string with an enum is a type with a constant for each value where
 *   it is declared, and `string` where a type is written.
 * - A `$ref` is the name of its target where it is declared, and a
 *   pointer to it where a type is written and the value can be absent.
 *
 * - An object with properties is a struct where it is declared. Where a
 *   type is written and the value can be absent, it is a pointer to the
 *   struct. The parser makes each object of the document a component, so
 *   a type position of a document has a `$ref` to it and not the object.
 */
type Position = { declares: string } | undefined

/**
 * The router for one position. It is the one place where the type of a
 * schema chooses its producer.
 */
const toGoJsonValue = (position: Position): SchemaToValueFn =>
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

  const generatorKey = toGeneratorOnlyKey({ generatorId: goJsonEntry.id })

  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref':
      return position === undefined
        ? new GoJsonRef({ context, destinationPath, ref: schema, modifiers })
        : new GoJsonDeclaredRef({ context, destinationPath, ref: schema, modifiers })
    case 'array':
      return new GoJsonArray({
        context,
        destinationPath,
        modifiers,
        items: schema.items,
        generatorKey,
        schema,
      })
    case 'object':
      return position === undefined
        ? new GoJsonObject({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
        })
        : new GoJsonDeclaredObject({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
        })
    case 'union':
      return new GoJsonUnion({
        context,
        destinationPath,
        members: schema.members,
        discriminator: schema.discriminator,
        modifiers,
        generatorKey,
        schema,
      })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-go-json cannot render: Go has no intersection of types. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return position === undefined
        ? new GoJsonString({
          context,
          stringSchema: schema,
          modifiers,
          destinationPath,
          generatorKey,
        })
        : new GoJsonDeclaredString({
          context,
          stringSchema: schema,
          modifiers,
          destinationPath,
          generatorKey,
          typeName: position.declares,
        })
    case 'number':
      return new GoJsonNumber({ context, schema, modifiers, generatorKey })
    case 'integer':
      return new GoJsonInteger({ context, schema, modifiers, generatorKey })
    case 'boolean':
      return new GoJsonBoolean({ context, schema, modifiers, generatorKey })
    case 'void':
      return new GoJsonVoid({ context, generatorKey })
    case 'unknown':
      return new GoJsonUnknown({ context, generatorKey, schema })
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
 * The producer of a schema's Go type, as it is written in a field, a
 * parameter or a result (`string`, `[]Pet`, `*Pet`).
 *
 * It is exported for generators that write types of their own, such as
 * the parameters of a client method.
 */
export const toGoJsonType: SchemaToValueFn = toGoJsonValue(undefined)

/** The router for a schema as the value of the declaration of `typeName`. */
export const toGoJsonDeclaration = (typeName: string): SchemaToValueFn =>
  toGoJsonValue({ declares: typeName })
