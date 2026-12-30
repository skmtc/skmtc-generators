import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaToValueFn, SchemaType } from '@skmtc/core/TypeSystem'
import { pydanticEntry } from './mod.ts'
import { PydanticArray } from './PydanticArray.ts'
import { PydanticDeclaredObject, PydanticObject } from './PydanticObject.ts'
import { PydanticRef } from './PydanticRef.ts'
import { PydanticString } from './PydanticString.ts'
import { PydanticUnion } from './PydanticUnion.ts'
import {
  PydanticBoolean,
  PydanticInteger,
  PydanticNumber,
  PydanticUnknown,
  PydanticVoid,
} from './PydanticScalars.ts'

/**
 * Where a schema renders. Python writes an object with properties as a
 * class where it is declared, and cannot write it where a type is
 * written. Every other schema renders the same in both.
 */
type Position = 'type' | 'declaration'

/**
 * The router for one position. It is the one place where the type of a
 * schema chooses its producer.
 */
const toPydanticValue = (position: Position): SchemaToValueFn =>
(
  { schema: schemaNode, destinationPath, required, context },
) => {
  // TypeScript does not narrow a type parameter by discriminant, so the
  // schema is widened to the union that the switch narrows.
  const schema: SchemaType = schemaNode

  const modifiers: Modifiers = {
    // `undefined` is a caller that does not say it: the value can be absent.
    required,
    nullable: 'nullable' in schema && schema.nullable,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: pydanticEntry.id })

  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref':
      return new PydanticRef({ context, destinationPath, ref: schema, modifiers })
    case 'array':
      return new PydanticArray({
        context,
        destinationPath,
        modifiers,
        items: schema.items,
        generatorKey,
        schema,
      })
    case 'object':
      return position === 'declaration'
        ? new PydanticDeclaredObject({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
        })
        : new PydanticObject({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
        })
    case 'union':
      return new PydanticUnion({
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
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-pydantic cannot render: Python has no intersection of types. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return new PydanticString({
        context,
        stringSchema: schema,
        modifiers,
        destinationPath,
        generatorKey,
      })
    case 'number':
      return new PydanticNumber({ context, schema, modifiers, generatorKey })
    case 'integer':
      return new PydanticInteger({
        context,
        schema,
        modifiers,
        destinationPath,
        generatorKey,
      })
    case 'boolean':
      return new PydanticBoolean({
        context,
        schema,
        modifiers,
        destinationPath,
        generatorKey,
      })
    case 'void':
      return new PydanticVoid({ context, generatorKey })
    case 'unknown':
      return new PydanticUnknown({ context, generatorKey, schema })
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
 * The producer of a schema's Python type, as it is written in an
 * annotation (`str`, `list[Pet]`, `Pet | None`).
 *
 * It is exported for generators that write annotations of their own, such
 * as the parameters of a client method.
 */
export const toPydanticType: SchemaToValueFn = toPydanticValue('type')

/** The producer of a schema as the value of its own declaration. */
export const toPydanticDeclaration: SchemaToValueFn = toPydanticValue('declaration')
