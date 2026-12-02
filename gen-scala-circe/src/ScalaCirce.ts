import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaToValueFn, SchemaType } from '@skmtc/core/TypeSystem'
import type { ScalaEntityType } from '@skmtc/lang-scala/createIdentifier'
import { scalaCirceEntry } from './mod.ts'
import { ScalaCirceArray } from './ScalaCirceArray.ts'
import { ScalaCirceDeclaredObject, ScalaCirceObject } from './ScalaCirceObject.ts'
import { ScalaCirceDeclaredRef, ScalaCirceRef } from './ScalaCirceRef.ts'
import { ScalaCirceDeclaredString, ScalaCirceString } from './ScalaCirceString.ts'
import { ScalaCirceUnion } from './ScalaCirceUnion.ts'
import {
  ScalaCirceBoolean,
  ScalaCirceInteger,
  ScalaCirceNumber,
  ScalaCirceUnknown,
  ScalaCirceVoid,
} from './ScalaCirceScalars.ts'

/**
 * The declaration that a schema is the value of: its name, and its kind
 * from `toIdentifierType` in `base.ts`.
 */
export type Declaration = {
  name: string
  kind: ScalaEntityType
}

/**
 * Where a schema renders. Scala writes three schemas in two ways:
 *
 * - An object with properties is a case class where it is declared, and
 *   the name of that class where a type is written.
 * - A string with an enum is an enum where it is declared, and `String`
 *   where a type is written.
 * - A `$ref` is the name of its target where it is declared, and an
 *   `Option` of it where a type is written and the value can be absent.
 */
type Position = Declaration | undefined

/**
 * The router for one position. It is the one place where the type of a
 * schema chooses its producer.
 */
const toScalaCirceValue = (position: Position): SchemaToValueFn =>
(
  { schema: schemaNode, destinationPath, required, context },
) => {
  // TypeScript does not narrow a type parameter by discriminant, so the
  // schema is widened to the union that the switch narrows.
  const schema: SchemaType = schemaNode

  const modifiers: Modifiers = {
    required,
    // A declared type is never an `Option`: `null` is a fact of where it
    // is used, and each reference to the declaration says it.
    nullable: position === undefined && 'nullable' in schema ? schema.nullable : undefined,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: scalaCirceEntry.id })

  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref':
      return position === undefined
        ? new ScalaCirceRef({ context, destinationPath, ref: schema, modifiers })
        : new ScalaCirceDeclaredRef({ context, destinationPath, ref: schema, modifiers })
    case 'array':
      return new ScalaCirceArray({
        context,
        destinationPath,
        modifiers,
        items: schema.items,
        generatorKey,
        schema,
      })
    case 'object':
      return position === undefined
        ? new ScalaCirceObject({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
        })
        : new ScalaCirceDeclaredObject({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
          declaration: position,
        })
    case 'union':
      return new ScalaCirceUnion({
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
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-scala-circe cannot render: a case class has no intersection with another type. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return position === undefined
        ? new ScalaCirceString({
          context,
          stringSchema: schema,
          modifiers,
          destinationPath,
          generatorKey,
        })
        : new ScalaCirceDeclaredString({
          context,
          stringSchema: schema,
          modifiers,
          destinationPath,
          generatorKey,
          declaration: position,
        })
    case 'number':
      return new ScalaCirceNumber({ context, schema, modifiers, generatorKey })
    case 'integer':
      return new ScalaCirceInteger({ context, schema, modifiers, generatorKey })
    case 'boolean':
      return new ScalaCirceBoolean({ context, schema, modifiers, generatorKey })
    case 'void':
      return new ScalaCirceVoid({ context, generatorKey })
    case 'unknown':
      return new ScalaCirceUnknown({ context, destinationPath, modifiers, generatorKey, schema })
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
 * The producer of a schema's Scala type, as it is written in a field or
 * in a type argument (`String`, `List[Pet]`, `Option[Pet]`).
 *
 * It is exported for generators that write types of their own, such as
 * the parameters of a client method.
 */
export const toScalaCirceType: SchemaToValueFn = toScalaCirceValue(undefined)

/** The router for a schema as the value of a declaration. */
export const toScalaCirceDeclaration = (declaration: Declaration): SchemaToValueFn =>
  toScalaCirceValue(declaration)
