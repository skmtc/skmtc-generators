import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import type { SchemaType } from '@skmtc/core/TypeSystem'
import { JacksonArray } from './JacksonArray.ts'
import { JacksonObject } from './JacksonObject.ts'
import { JacksonRef } from './JacksonRef.ts'
import { JacksonString } from './JacksonString.ts'
import { JacksonUnion } from './JacksonUnion.ts'
import {
  JacksonBoolean,
  JacksonInteger,
  JacksonNumber,
  JacksonUnknown,
  JacksonVoid,
} from './JacksonScalars.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/**
 * The model that a schema declares: set where the schema is the model of
 * the file, and not a type that the file writes.
 */
export type JacksonModel = {
  /** The name of the type that the model declares. */
  name: string
  /** The name of the schema of the model, which a sealed union knows it by. */
  schemaName: string
}

/** Arguments for {@link toJacksonValue}. */
export type JacksonTypeArgs = {
  context: GenerateContextType
  /** The file that writes the type. */
  destinationPath: WorkspacePath
  schema: SchemaType
  /**
   * The declaration position: the schema is the model of the file. An
   * object, a string and a union then render their declaration. It is
   * `nothing` where a type is written.
   */
  model: Maybe<JacksonModel>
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
 * The router: the producer of a schema. It is the one place where the
 * type of a schema chooses a producer.
 *
 * Where a type is written, each producer renders the Java type of its
 * schema: `String`, `List<Pet>`, `Pet`. The parser makes each object,
 * union and enum of the document a component, so such a position has a
 * `$ref` to it.
 *
 * Java writes three schemas in another way where they are declared, as
 * the model of a file (`model` is set). `JacksonObject`, `JacksonString`
 * and `JacksonUnion` then render the declaration: a record, an enum, a
 * sealed interface. Every other producer has no declaration of its own,
 * and the projection puts its type in a record with the one component
 * `value`.
 *
 * It is exported for generators that write types of their own, such as
 * the parameters of a client method.
 */
export const toJacksonValue = (
  { schema, destinationPath, context, model }: JacksonTypeArgs,
): JacksonType => {
  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref':
      return new JacksonRef({ context, destinationPath, ref: schema })
    case 'array':
      return new JacksonArray({ context, destinationPath, schema })
    case 'object':
      return new JacksonObject({
        context,
        destinationPath,
        objectSchema: schema,
        model: model.valueOrElse(() => {
          throw new Error(
            `${schema.stackTrail.toSchemaPointer()} is an object where a type is written, which gen-java-jackson cannot render: Java can only name a record there. The parser makes each object of the document a component, so such a position has a $ref.`,
          )
        }),
      })
    case 'union':
      return new JacksonUnion({ context, destinationPath, schema, model })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-java-jackson cannot render: Java has no intersection of types. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return new JacksonString({
        context,
        destinationPath,
        stringSchema: schema,
        model,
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
