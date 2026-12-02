import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaToValueFn, SchemaType } from '@skmtc/core/TypeSystem'
import { erlangJsonEntry } from './mod.ts'
import { ErlangJsonArray } from './ErlangJsonArray.ts'
import { ErlangJsonObject } from './ErlangJsonObject.ts'
import { ErlangJsonRef } from './ErlangJsonRef.ts'
import { ErlangJsonString } from './ErlangJsonString.ts'
import { ErlangJsonUnion } from './ErlangJsonUnion.ts'
import {
  ErlangJsonBoolean,
  ErlangJsonInteger,
  ErlangJsonNumber,
  ErlangJsonUnknown,
  ErlangJsonVoid,
} from './ErlangJsonScalars.ts'

/**
 * The router for the type of a schema, as it is written in a `-type`, a
 * field of a map or a `-spec` (`binary()`, `[pet_model:t()]`). It is the
 * one place where the type of a schema chooses the producer of its type.
 * `toErlangJsonDecodeValue` in `ErlangJsonDecoder.ts` chooses the producer of
 * the code that reads the same schema.
 *
 * It is exported for generators that write types of their own, such as
 * the spec of a client function.
 */
export const toErlangJsonType: SchemaToValueFn = (
  { schema: schemaNode, destinationPath, required, context },
) => {
  // TypeScript does not narrow a type parameter by discriminant, so the
  // schema is widened to the union that the switch narrows.
  const schema: SchemaType = schemaNode

  const modifiers: Modifiers = {
    required,
    nullable: 'nullable' in schema ? schema.nullable : undefined,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: erlangJsonEntry.id })

  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref':
      return new ErlangJsonRef({
        context,
        destinationPath,
        ref: schema,
        modifiers,
      })
    case 'array':
      return new ErlangJsonArray({
        context,
        destinationPath,
        modifiers,
        items: schema.items,
        generatorKey,
        schema,
      })
    case 'object':
      return new ErlangJsonObject({
        context,
        destinationPath,
        objectSchema: schema,
        modifiers,
        generatorKey,
      })
    case 'union':
      return new ErlangJsonUnion({
        context,
        discriminator: schema.discriminator,
        modifiers,
        generatorKey,
        schema,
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
      })
    case 'number':
      return new ErlangJsonNumber({ context, schema, modifiers, generatorKey })
    case 'integer':
      return new ErlangJsonInteger({ context, schema, modifiers, generatorKey })
    case 'boolean':
      return new ErlangJsonBoolean({ context, schema, modifiers, generatorKey })
    case 'void':
      return new ErlangJsonVoid({ context, generatorKey })
    case 'unknown':
      return new ErlangJsonUnknown({ context, generatorKey, schema })
    // A variant that core adds fails to compile here until it has a case.
    default: {
      const _exhaustive: never = schema
      throw new Error(
        `Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`,
      )
    }
  }
}
