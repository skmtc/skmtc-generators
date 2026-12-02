import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { SchemaType } from '@skmtc/core/TypeSystem'
import type { JavaBlockItem } from '@skmtc/lang-java/JavaBlock'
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

/** Arguments for {@link toJacksonValue}. */
export type JacksonTypeArgs = {
  context: GenerateContextType
  /** The file that writes the type. */
  destinationPath: string
  schema: SchemaType
  /**
   * The name of the type that the schema declares when it is an inline
   * object or an inline enum: the name of what holds it and its place
   * there, such as `OrderShipTo` and `CreateApiPetsBody`. Each inline
   * schema of one file needs a name of its own.
   */
  inlineName: string
}

/** What a schema is where a type is written. */
export type JacksonType =
  | CustomValue
  | JacksonRef
  | JacksonArray
  | JacksonObject
  | JacksonUnion
  | JacksonString
  | JacksonNumber
  | JacksonInteger
  | JacksonBoolean
  | JacksonVoid
  | JacksonUnknown

/**
 * The router for a type position: the producer of a schema's Java type,
 * as it is written in a component (`String`, `List<Pet>`, `Pet`). It is
 * the one place where the type of a schema chooses the producer of a
 * type.
 *
 * It is exported for generators that write types of their own, such as
 * the parameters of a client method.
 */
export const toJacksonValue = (
  { schema, destinationPath, context, inlineName }: JacksonTypeArgs,
): JacksonType => {
  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref':
      return new JacksonRef({ context, destinationPath, ref: schema })
    case 'array':
      return new JacksonArray({ context, destinationPath, schema, inlineName })
    case 'object':
      return new JacksonObject({
        context,
        destinationPath,
        objectSchema: schema,
        inlineName,
      })
    case 'union':
      return new JacksonUnion({ context, destinationPath, schema })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-java-jackson cannot render: Java has no intersection of types. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return new JacksonString({
        context,
        destinationPath,
        stringSchema: schema,
        inlineName,
      })
    case 'number':
      return new JacksonNumber({ context, schema })
    case 'integer':
      return new JacksonInteger({ context, schema })
    case 'boolean':
      return new JacksonBoolean({ context, schema })
    case 'void':
      return new JacksonVoid({ context })
    case 'unknown':
      return new JacksonUnknown({ context })
    // A variant that core adds fails to compile here until it has a case.
    default: {
      const _exhaustive: never = schema
      throw new Error(
        `Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`,
      )
    }
  }
}

/** Arguments for {@link toJacksonDeclaredValue}. */
export type JacksonDeclarationArgs = {
  context: GenerateContextType
  /** The file of the model. */
  destinationPath: string
  schema: SchemaType
  /** The name of the type that the model declares. */
  name: string
  /** The nested types of the file, which the declaration renders in its body. */
  nestedTypes: JavaBlockItem
}

/** What a model is declared as. */
export type JacksonDeclaration =
  | JacksonDeclaredObject
  | JacksonDeclaredString
  | JacksonValueRecord

/**
 * The router for a declaration: the producer of a model's own type.
 *
 * Java writes two schemas in another way where they are declared:
 *
 * - An object with properties is a record with a component for each
 *   property, and the name of that record where a type is written.
 * - A string with an enum is an enum with a constant for each value, and
 *   the name of that enum where a type is written.
 *
 * Every other schema has no declaration of its own in Java, which has no
 * alias. It is a record with the one component `value`, of the type that
 * the type position writes.
 */
export const toJacksonDeclaredValue = (
  { schema, destinationPath, context, name, nestedTypes }:
    JacksonDeclarationArgs,
): JacksonDeclaration => {
  switch (schema.type) {
    case 'object':
      return new JacksonDeclaredObject({
        context,
        destinationPath,
        objectSchema: schema,
        name,
        nestedTypes,
      })
    case 'string':
      return new JacksonDeclaredString({
        context,
        destinationPath,
        stringSchema: schema,
        name,
        nestedTypes,
      })
    case 'custom':
    case 'ref':
    case 'array':
    case 'union':
    case 'intersection':
    case 'number':
    case 'integer':
    case 'boolean':
    case 'void':
    case 'unknown':
      return new JacksonValueRecord({
        context,
        destinationPath,
        name,
        nestedTypes,
        description: 'description' in schema ? schema.description : undefined,
        type: toJacksonValue({
          context,
          destinationPath,
          schema,
          inlineName: name,
        }),
      })
    // A variant that core adds fails to compile here until it has a case.
    default: {
      const _exhaustive: never = schema
      throw new Error(
        `Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`,
      )
    }
  }
}
