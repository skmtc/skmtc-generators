import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaToValueFn, SchemaType } from '@skmtc/core/TypeSystem'
import { bloodJsonEntry } from './mod.ts'
import { BloodJsonArray } from './BloodJsonArray.ts'
import { BloodJsonEnum } from './BloodJsonEnum.ts'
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
import { BloodJsonStruct } from './BloodJsonStruct.ts'
import { BloodJsonUnion } from './BloodJsonUnion.ts'
import { StringEnum } from './StringEnum.ts'

/**
 * Where a schema renders. An object with properties, a string with an
 * `enum` and a union are the body of a struct or an enum where they are
 * declared, and Blood can only name them where a type is written. The
 * parser makes each of them a component, so such a position has a `$ref`.
 *
 * The declared type is never an `Option` for its own `null`: each reference
 * to the model says that.
 */
type Position = 'declaration' | 'type'

/**
 * The router for one position. It is the one place where the type of a
 * schema chooses its producer.
 */
const toBloodJsonValue = (position: Position): SchemaToValueFn =>
(
  { schema: schemaNode, destinationPath, required, context },
) => {
  // TypeScript does not narrow a type parameter by discriminant, so the
  // schema is widened to the union that the switch narrows.
  const schema: SchemaType = schemaNode

  const declares = position === 'declaration'

  const modifiers: Modifiers = {
    required,
    nullable: !declares && 'nullable' in schema ? schema.nullable : undefined,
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
      return declares && !isEmpty(schema.properties)
        ? new BloodJsonStruct({ context, destinationPath, modifiers, schema, generatorKey })
        : new BloodJsonObject({ context, destinationPath, modifiers, schema, generatorKey })
    case 'union':
      if (!declares) {
        throw new Error(
          `${schema.stackTrail.toSchemaPointer()} is a union where a type is written, which gen-blood-json cannot render: Blood can only name an enum there. The parser makes each union of the document a component, so such a position has a $ref.`,
        )
      }

      return new BloodJsonUnion({ context, destinationPath, modifiers, schema, generatorKey })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-blood-json cannot render: Blood has no intersection of types. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return declares && new StringEnum(schema).isDeclared
        ? new BloodJsonEnum({ context, modifiers, schema, generatorKey })
        : new BloodJsonString({ context, destinationPath, modifiers, schema, generatorKey })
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

/** The router for a schema as the value of a model's own declaration. */
export const toBloodJsonDeclaration: SchemaToValueFn = toBloodJsonValue('declaration')
