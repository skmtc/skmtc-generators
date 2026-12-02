import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaToValueFn, SchemaType, TypeSystemArgs } from '@skmtc/core/TypeSystem'
import { jacksonEntry } from './mod.ts'
import { JacksonArray } from './JacksonArray.ts'
import { JacksonDeclaredObject, JacksonObject } from './JacksonObject.ts'
import { JacksonRef } from './JacksonRef.ts'
import { JacksonDeclaredString, JacksonString } from './JacksonString.ts'
import { JacksonUnion } from './JacksonUnion.ts'
import { JacksonValueRecord } from './JacksonValueRecord.ts'
import {
  JacksonBoolean,
  JacksonInteger,
  JacksonNumber,
  JacksonUnknown,
  JacksonVoid,
} from './JacksonScalars.ts'

/**
 * The router for a type position: the producer of a schema's Java type,
 * as it is written in a component (`String`, `List<Pet>`, `Pet`). It is
 * the one place where the type of a schema chooses the producer of a
 * type.
 *
 * It is exported for generators that write types of their own, such as
 * the parameters of a client method.
 */
export const toJacksonType: SchemaToValueFn = (
  { schema: schemaNode, destinationPath, required, context },
) => {
  // TypeScript does not narrow a type parameter by discriminant, so the
  // schema is widened to the union that the switch narrows.
  const schema: SchemaType = schemaNode

  const modifiers: Modifiers = {
    required,
    nullable: 'nullable' in schema ? schema.nullable : undefined,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: jacksonEntry.id })

  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref':
      return new JacksonRef({ context, destinationPath, ref: schema, modifiers })
    case 'array':
      return new JacksonArray({
        context,
        destinationPath,
        modifiers,
        items: schema.items,
        generatorKey,
        schema,
      })
    case 'object':
      return new JacksonObject({
        context,
        destinationPath,
        objectSchema: schema,
        modifiers,
        generatorKey,
      })
    case 'union':
      return new JacksonUnion({
        context,
        destinationPath,
        discriminator: schema.discriminator,
        modifiers,
        generatorKey,
        schema,
      })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-java-jackson cannot render: Java has no intersection of types. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return new JacksonString({
        context,
        stringSchema: schema,
        modifiers,
        destinationPath,
        generatorKey,
      })
    case 'number':
      return new JacksonNumber({ context, schema, modifiers, generatorKey })
    case 'integer':
      return new JacksonInteger({ context, schema, modifiers, generatorKey })
    case 'boolean':
      return new JacksonBoolean({ context, schema, modifiers, generatorKey })
    case 'void':
      return new JacksonVoid({ context, generatorKey })
    case 'unknown':
      return new JacksonUnknown({ context, generatorKey, schema })
    // A variant that core adds fails to compile here until it has a case.
    default: {
      const _exhaustive: never = schema
      throw new Error(
        `Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`,
      )
    }
  }
}

/** What a model is declared as: the value of its definition. */
export type JacksonDeclaration =
  | JacksonDeclaredObject
  | JacksonDeclaredString
  | JacksonValueRecord

/**
 * The router for a declaration of the type `typeName`: the producer of
 * what follows the head of a model (`public record Order`).
 *
 * Java writes two schemas in another way where they are declared:
 *
 * - An object with properties is a record with a component for each
 *   property, and the name of that record where a type is written.
 * - A string with an enum is an enum with a constant for each value, and
 *   `String` where a type is written.
 *
 * Every other schema has no declaration of its own in Java, which has no
 * alias. It is a record with the one component `value`, of the type that
 * the type position writes.
 */
export const toJacksonDeclaredValue = (typeName: string) =>
(
  args: TypeSystemArgs<SchemaType>,
): JacksonDeclaration => {
  const { schema, destinationPath, context } = args

  const generatorKey = toGeneratorOnlyKey({ generatorId: jacksonEntry.id })

  switch (schema.type) {
    case 'object':
      return new JacksonDeclaredObject({
        context,
        destinationPath,
        objectSchema: schema,
        generatorKey,
        typeName,
      })
    case 'string':
      return new JacksonDeclaredString({
        context,
        destinationPath,
        stringSchema: schema,
        generatorKey,
        typeName,
      })
    default:
      return new JacksonValueRecord({
        context,
        destinationPath,
        generatorKey,
        typeName,
        description: 'description' in schema ? schema.description : undefined,
        type: toJacksonType(args),
      })
  }
}
