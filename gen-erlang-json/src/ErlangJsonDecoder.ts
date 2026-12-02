import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaType } from '@skmtc/core/TypeSystem'
import { ErlangJsonArrayDecoder } from './ErlangJsonArray.ts'
import { ErlangJsonNullable } from './ErlangJsonNullable.ts'
import { ErlangJsonObjectDecoder } from './ErlangJsonObject.ts'
import { ErlangJsonRefDecoder } from './ErlangJsonRef.ts'
import { ErlangJsonPass } from './ErlangJsonScalars.ts'
import { ErlangJsonStringDecoder } from './ErlangJsonString.ts'

/**
 * A producer of the code that reads one JSON value into its Erlang value.
 *
 * `identity` says that the code gives the value back as it is: a binary,
 * a number, or a list of them. The producer that holds such a part writes
 * the variable, and no code around it.
 */
export type ErlangJsonDecoder = {
  identity: boolean
  toString(): string
}

/** Arguments for {@link toErlangJsonDecodeValue}. */
export type ErlangJsonDecoderArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: SchemaType
  /** The variable that holds the JSON value, as `json:decode/1` gave it. */
  subject: string
  /** How many variables of generated code are around this value: see `toVariable` in `base.ts`. */
  depth: number
}

/**
 * The router for the code that reads a schema: an expression over the
 * variable `subject`, which gives the value of the type that
 * `toErlangJsonType` writes for the same schema. It is the one place
 * where the type of a schema chooses the producer of that code.
 *
 * It is exported for generators that read a response of their own.
 */
export const toErlangJsonDecodeValue = (
  { context, destinationPath, schema, subject, depth }: ErlangJsonDecoderArgs,
): ErlangJsonDecoder => {
  const modifiers: Modifiers = {
    required: true,
    nullable: 'nullable' in schema ? schema.nullable : undefined,
  }

  switch (schema.type) {
    case 'ref':
      return new ErlangJsonNullable({
        subject,
        modifiers,
        decoder: new ErlangJsonRefDecoder({
          context,
          destinationPath,
          ref: schema,
          subject,
        }),
      })
    case 'array':
      return new ErlangJsonNullable({
        subject,
        modifiers,
        decoder: new ErlangJsonArrayDecoder({
          context,
          destinationPath,
          items: schema.items,
          subject,
          depth,
        }),
      })
    case 'object':
      return new ErlangJsonNullable({
        subject,
        modifiers,
        decoder: new ErlangJsonObjectDecoder({
          context,
          destinationPath,
          objectSchema: schema,
          subject,
          depth,
        }),
      })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-erlang-json cannot render: Erlang has no intersection of types. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return new ErlangJsonStringDecoder({
        stringSchema: schema,
        modifiers,
        subject,
      })
    // These are the same value in JSON and in Erlang. A union is read as
    // it is: see `ErlangJsonUnion`.
    case 'custom':
    case 'union':
    case 'number':
    case 'integer':
    case 'boolean':
    case 'void':
    case 'unknown':
      return new ErlangJsonPass({ subject })
    // A variant that core adds fails to compile here until it has a case.
    default: {
      const _exhaustive: never = schema
      throw new Error(
        `Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`,
      )
    }
  }
}
