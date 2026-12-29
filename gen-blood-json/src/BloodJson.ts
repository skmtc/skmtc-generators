import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaToValueFn, SchemaType } from '@skmtc/core/TypeSystem'
import { bloodJsonEntry } from './mod.ts'
import { BloodJsonArray } from './BloodJsonArray.ts'
import { BloodJsonObject } from './BloodJsonObject.ts'
import { BloodJsonRef } from './BloodJsonRef.ts'
import {
  BloodJsonBoolean,
  BloodJsonInteger,
  BloodJsonNumber,
  BloodJsonUnknown,
  BloodJsonVoid,
} from './BloodJsonScalars.ts'
import { BloodJsonString } from './BloodJsonString.ts'

/**
 * Where a type is written. In the declaration of a model, the type is never
 * an `Option` for its own `null`: each reference to the model says that.
 */
type Position = 'declaration' | 'type'

/**
 * The router for one position. It is the one place where the type of a
 * schema chooses its producer.
 *
 * An object with properties, a union and an intersection have no type in
 * place. The parser makes each object and each union of the document a
 * component, so such a place has a `$ref`.
 */
const toBloodJsonValue = (position: Position): SchemaToValueFn =>
(
  { schema: schemaNode, destinationPath, required, context },
) => {
  // TypeScript does not narrow a type parameter by discriminant, so the
  // schema is widened to the union that the switch narrows.
  const schema: SchemaType = schemaNode

  const modifiers: Modifiers = {
    required,
    nullable: position === 'type' && 'nullable' in schema ? schema.nullable : undefined,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: bloodJsonEntry.id })

  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref':
      return new BloodJsonRef({ context, destinationPath, ref: schema, modifiers })
    case 'array':
      return new BloodJsonArray({ context, destinationPath, modifiers, schema, generatorKey })
    case 'object':
      return new BloodJsonObject({ context, destinationPath, modifiers, schema, generatorKey })
    case 'union':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is a union where a type is written, which gen-blood-json cannot render: Blood can only name an enum there. The parser makes each union of the document a component, so such a position has a $ref.`,
      )
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-blood-json cannot render: Blood has no intersection of types. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return new BloodJsonString({ context, destinationPath, modifiers, schema, generatorKey })
    case 'number':
      return new BloodJsonNumber({ context, schema, modifiers, generatorKey })
    case 'integer':
      return new BloodJsonInteger({ context, schema, modifiers, generatorKey })
    case 'boolean':
      return new BloodJsonBoolean({ context, schema, modifiers, generatorKey })
    case 'void':
      return new BloodJsonVoid({ context, generatorKey })
    case 'unknown':
      return new BloodJsonUnknown({ context, generatorKey, modifiers, schema })
    // A variant that core adds fails to compile here until it has a case.
    default: {
      const _exhaustive: never = schema
      throw new Error(`Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`)
    }
  }
}

/**
 * The producer of a schema's Blood type, as it is written in a field or a
 * variant: `str`, `Vec<Cake>`, `Option<Flavor>`.
 *
 * It is exported for generators that write types of their own, such as the
 * parameters of a client.
 */
export const toBloodJsonType: SchemaToValueFn = toBloodJsonValue('type')

/** The router for the type that a model of one value holds. */
export const toBloodJsonDeclaredType: SchemaToValueFn = toBloodJsonValue('declaration')
