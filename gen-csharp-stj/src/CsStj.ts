import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaToValueFn, SchemaType } from '@skmtc/core/TypeSystem'
import { csStjEntry } from './mod.ts'
import { CsStjArray, CsStjDeclaredArray } from './CsStjArray.ts'
import { CsStjEnum } from './CsStjEnum.ts'
import type { Position } from './CsStjLeaf.ts'
import { CsStjDeclaredObject, CsStjObject } from './CsStjObject.ts'
import { CsStjDeclaredRef, CsStjRef } from './CsStjRef.ts'
import {
  CsStjBoolean,
  CsStjInteger,
  CsStjNumber,
  CsStjString,
  CsStjUnion,
  CsStjUnknown,
} from './CsStjScalars.ts'

/**
 * The router for one position. It is the one place where the type of a
 * schema chooses its producer.
 */
const toCsStjValue = (position: Position): SchemaToValueFn =>
(
  { schema: schemaNode, destinationPath, required, context },
) => {
  // TypeScript does not narrow a type parameter by discriminant, so the
  // schema is widened to the union that the switch narrows.
  const schema: SchemaType = schemaNode

  const modifiers: Modifiers = {
    required,
    nullable: 'nullable' in schema ? schema.nullable : undefined,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: csStjEntry.id })

  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref':
      return position === undefined
        ? new CsStjRef({ context, destinationPath, ref: schema, modifiers })
        : new CsStjDeclaredRef({
          context,
          destinationPath,
          ref: schema,
          modifiers,
        })
    case 'array':
      return position === undefined
        ? new CsStjArray({
          context,
          destinationPath,
          schema,
          modifiers,
          generatorKey,
        })
        : new CsStjDeclaredArray({
          context,
          destinationPath,
          schema,
          modifiers,
          generatorKey,
        })
    case 'object':
      return position === undefined
        ? new CsStjObject({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
        })
        : new CsStjDeclaredObject({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
          typeName: position.declares,
        })
    case 'union':
      return new CsStjUnion({
        context,
        destinationPath,
        discriminator: schema.discriminator,
        modifiers,
        position,
        generatorKey,
        schema,
      })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-csharp-stj cannot render: C# has no intersection of types. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      // An inline enum has no type of its own, and is a string.
      return position !== undefined && schema.enums !== undefined
        ? new CsStjEnum({
          context,
          destinationPath,
          schema,
          modifiers,
          typeName: position.declares,
          generatorKey,
        })
        : new CsStjString({
          context,
          destinationPath,
          schema,
          modifiers,
          position,
          generatorKey,
        })
    case 'number':
      return new CsStjNumber({
        context,
        destinationPath,
        schema,
        modifiers,
        position,
        generatorKey,
      })
    case 'integer':
      return new CsStjInteger({
        context,
        destinationPath,
        schema,
        modifiers,
        position,
        generatorKey,
      })
    case 'boolean':
      return new CsStjBoolean({
        context,
        destinationPath,
        schema,
        modifiers,
        position,
        generatorKey,
      })
    case 'void':
      throw new Error(
        `A schema of no value reached gen-csharp-stj, which cannot render it: C# has no type for no value in a property or a type argument. The generator that inserts the schema writes the C# form itself: a method that returns Task.`,
      )
    case 'unknown':
      return new CsStjUnknown({
        context,
        destinationPath,
        modifiers,
        position,
        generatorKey,
        schema,
      })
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
 * The producer of a schema's C# type, as it is written in a property or a
 * type argument (`string`, `IReadOnlyList<Pet>`, `Pet?`).
 *
 * It is exported for generators that write types of their own, such as
 * the parameters of a client method.
 */
export const toCsStjType: SchemaToValueFn = toCsStjValue(undefined)

/** The router for a schema as the value of the declaration of `typeName`. */
export const toCsStjDeclaration = (typeName: string): SchemaToValueFn =>
  toCsStjValue({ declares: typeName })
