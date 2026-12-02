import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaToValueFn, SchemaType } from '@skmtc/core/TypeSystem'
import { typedDictEntry } from './mod.ts'
import { TypedDictArray } from './TypedDictArray.ts'
import {
  TypedDictDeclaredObject,
  TypedDictObject,
} from './TypedDictObject.ts'
import { TypedDictRef } from './TypedDictRef.ts'
import { TypedDictString } from './TypedDictString.ts'
import { TypedDictUnion } from './TypedDictUnion.ts'
import {
  TypedDictBoolean,
  TypedDictInteger,
  TypedDictNumber,
  TypedDictUnknown,
  TypedDictVoid,
} from './TypedDictScalars.ts'

/**
 * The router for one position. It is the one place where the type of a
 * schema chooses its producer.
 *
 * Python writes an object with properties in two ways: a `TypedDict` where
 * it is declared, and the name of that `TypedDict` where a type is
 * written. Every other schema renders the same in both. `declaredAs` is
 * the name of the definition that the schema is the value of, and it is
 * `undefined` where a type is written.
 */
const toTypedDictValue = (declaredAs: string | undefined): SchemaToValueFn =>
(
  { schema: schemaNode, destinationPath, context },
) => {
  // TypeScript does not narrow a type parameter by discriminant, so the
  // schema is widened to the union that the switch narrows.
  const schema: SchemaType = schemaNode

  // A key that can be absent is `NotRequired[…]` on its field, so the
  // type of a value has one modifier: `nullable`.
  const modifiers: Modifiers = {
    required: true,
    nullable: 'nullable' in schema ? schema.nullable : undefined,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: typedDictEntry.id })

  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref':
      return new TypedDictRef({
        context,
        destinationPath,
        ref: schema,
        modifiers,
      })
    case 'array':
      return new TypedDictArray({
        context,
        destinationPath,
        modifiers,
        items: schema.items,
        generatorKey,
        schema,
      })
    case 'object':
      return declaredAs === undefined
        ? new TypedDictObject({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
        })
        : new TypedDictDeclaredObject({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
          name: declaredAs,
        })
    case 'union':
      return new TypedDictUnion({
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
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-typeddict cannot render: Python has no intersection of types. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return new TypedDictString({
        context,
        stringSchema: schema,
        modifiers,
        destinationPath,
        generatorKey,
      })
    case 'number':
      return new TypedDictNumber({ context, schema, modifiers, generatorKey })
    case 'integer':
      return new TypedDictInteger({
        context,
        schema,
        modifiers,
        destinationPath,
        generatorKey,
      })
    case 'boolean':
      return new TypedDictBoolean({
        context,
        schema,
        modifiers,
        destinationPath,
        generatorKey,
      })
    case 'void':
      return new TypedDictVoid({ context, generatorKey })
    case 'unknown':
      return new TypedDictUnknown({ context, generatorKey, schema })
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
 * annotation (`str`, `list[PetTypedDict]`, `PetTypedDict | None`).
 *
 * It is exported for generators that write annotations of their own, such
 * as the parameters of a client method.
 */
export const toTypedDictType: SchemaToValueFn = toTypedDictValue(undefined)

/**
 * The router for the value of the definition `name`. The functional form
 * of a `TypedDict` writes its own name.
 */
export const toTypedDictDeclaration = (name: string): SchemaToValueFn =>
  toTypedDictValue(name)
