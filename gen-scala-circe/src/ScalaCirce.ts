import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaToValueFn, SchemaType } from '@skmtc/core/TypeSystem'
import { scalaCirceEntry } from './mod.ts'
import { ScalaCirceArray } from './ScalaCirceArray.ts'
import { ScalaCirceDeclaredObject } from './ScalaCirceObject.ts'
import type { ScalaCircePlace } from './ScalaCircePlace.ts'
import { ScalaCirceDeclaredRef, ScalaCirceRef } from './ScalaCirceRef.ts'
import { ScalaCirceDeclaredString, ScalaCirceString } from './ScalaCirceString.ts'
import { ScalaCirceDeclaredUnion } from './ScalaCirceUnion.ts'
import {
  ScalaCirceBoolean,
  ScalaCirceInteger,
  ScalaCirceNumber,
  ScalaCirceUnknown,
  ScalaCirceVoid,
} from './ScalaCirceScalars.ts'

/**
 * The router: the one place where the type of a schema chooses its
 * producer. It takes the place where the schema renders, and gives the
 * function that renders a schema there.
 *
 * It is exported for generators that write types of their own, such as
 * the parameters of a client method. Such a generator gives the scope
 * that declares the type of an inline enum of one value, and the name of
 * that type. The parser makes each other object, enum and union a
 * component, so a type position has a `$ref` to it.
 */
export const toScalaCirceValue = (place: ScalaCircePlace): SchemaToValueFn =>
(
  { schema: schemaNode, destinationPath, required, context },
) => {
  // TypeScript does not narrow a type parameter by discriminant, so the
  // schema is widened to the union that the switch narrows.
  const schema: SchemaType = schemaNode

  const modifiers: Modifiers = {
    // `undefined` is a caller that does not say it: the value can be absent.
    required,
    // A declared type is never an `Option`: `null` is a fact of where it
    // is used, and each reference to the declaration says it.
    nullable: place.declares === undefined && 'nullable' in schema ? schema.nullable : false,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: scalaCirceEntry.id })

  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref':
      return place.declares === undefined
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
        place,
      })
    case 'object':
      if (place.declares === undefined) {
        throw new Error(
          `${schema.stackTrail.toSchemaPointer()} is an object where a type is written, which gen-scala-circe cannot render: a case class of Scala needs a name. The parser makes each object of the document a component, so such a position has a $ref.`,
        )
      }

      return new ScalaCirceDeclaredObject({
        context,
        destinationPath,
        objectSchema: schema,
        modifiers,
        generatorKey,
        place,
      })
    case 'union':
      if (place.declares === undefined) {
        throw new Error(
          `${schema.stackTrail.toSchemaPointer()} is a union where a type is written, which gen-scala-circe cannot render: an enum of Scala needs a name. The parser makes each union of the document a component, so such a position has a $ref.`,
        )
      }

      return new ScalaCirceDeclaredUnion({
        context,
        destinationPath,
        unionSchema: schema,
        modifiers,
        generatorKey,
        place,
      })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-scala-circe cannot render: a case class has no intersection with another type. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return place.declares === undefined
        ? new ScalaCirceString({
          context,
          stringSchema: schema,
          modifiers,
          destinationPath,
          generatorKey,
          place,
        })
        : new ScalaCirceDeclaredString({
          context,
          stringSchema: schema,
          modifiers,
          destinationPath,
          generatorKey,
          place,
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
