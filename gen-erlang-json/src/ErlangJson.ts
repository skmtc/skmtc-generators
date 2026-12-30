import type { Stringable } from '@skmtc/core/Stringable'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaType } from '@skmtc/core/TypeSystem'
import { erlangJsonEntry } from './mod.ts'
import { ErlangJsonArray } from './ErlangJsonArray.ts'
import { ErlangJsonObject } from './ErlangJsonObject.ts'
import { ErlangJsonRef } from './ErlangJsonRef.ts'
import { ErlangJsonString } from './ErlangJsonString.ts'
import { ErlangJsonUnion } from './ErlangJsonUnion.ts'
import {
  ErlangJsonBoolean,
  ErlangJsonCustom,
  ErlangJsonInteger,
  ErlangJsonNumber,
  ErlangJsonUnknown,
  ErlangJsonVoid,
} from './ErlangJsonScalars.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** Arguments for {@link toErlangJsonValue}. */
export type ErlangJsonArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: SchemaType
  required: boolean
  /** The variable that holds the JSON value, as `json:decode/1` gave it, for the code that reads it. */
  subject: Stringable
  /** How many variables of generated code are around this value: see `ErlangVariable`. */
  depth: number
}

/** What {@link toErlangJsonValue} gives: the producer of one schema type. */
export type ErlangJsonValue = ReturnType<typeof toErlangJsonValue>

/**
 * The router: the one place where the type of a schema chooses its
 * producer. A producer renders the type of the schema, as it is written
 * in a `-type`, a field of a map or a `-spec` (`binary()`,
 * `[pet_model:t()]`). Its `decoder` renders the code that reads the same
 * schema: an expression over the variable `subject`.
 */
export const toErlangJsonValue = (
  { schema, destinationPath, required, context, subject, depth }:
    ErlangJsonArgs,
) => {
  const modifiers: Modifiers = {
    required,
    nullable: 'nullable' in schema ? schema.nullable : false,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: erlangJsonEntry.id })

  switch (schema.type) {
    case 'custom':
      return new ErlangJsonCustom({ value: schema, subject })
    case 'ref':
      return new ErlangJsonRef({
        context,
        destinationPath,
        ref: schema,
        modifiers,
        subject,
      })
    case 'array':
      return new ErlangJsonArray({
        context,
        destinationPath,
        modifiers,
        generatorKey,
        schema,
        subject,
        depth,
      })
    case 'object':
      return new ErlangJsonObject({
        context,
        destinationPath,
        objectSchema: schema,
        modifiers,
        generatorKey,
        subject,
        depth,
      })
    case 'union':
      return new ErlangJsonUnion({
        context,
        destinationPath,
        modifiers,
        generatorKey,
        schema,
        subject,
        depth,
      })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-erlang-json cannot render: Erlang has no intersection of types. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return new ErlangJsonString({
        context,
        stringSchema: schema,
        modifiers,
        generatorKey,
        subject,
      })
    case 'number':
      return new ErlangJsonNumber({
        context,
        schema,
        modifiers,
        generatorKey,
        subject,
      })
    case 'integer':
      return new ErlangJsonInteger({
        context,
        schema,
        modifiers,
        generatorKey,
        subject,
      })
    case 'boolean':
      return new ErlangJsonBoolean({
        context,
        schema,
        modifiers,
        generatorKey,
        subject,
      })
    case 'void':
      return new ErlangJsonVoid({ context, generatorKey, subject })
    case 'unknown':
      return new ErlangJsonUnknown({ context, generatorKey, schema, subject })
    // A variant that core adds fails to compile here until it has a case.
    default: {
      const _exhaustive: never = schema
      throw new Error(
        `Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`,
      )
    }
  }
}
