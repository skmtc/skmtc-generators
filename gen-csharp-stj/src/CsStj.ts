import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaToValueFn, SchemaType } from '@skmtc/core/TypeSystem'
import { GENERATOR_ID, toIdentifierType } from './base.ts'
import { CsStjArray } from './CsStjArray.ts'
import { CsStjEnum } from './CsStjEnum.ts'
import { CsStjObject } from './CsStjObject.ts'
import { CsStjRecord } from './CsStjRecord.ts'
import { CsStjRef } from './CsStjRef.ts'
import {
  CsStjBoolean,
  CsStjInteger,
  CsStjNumber,
  CsStjString,
  CsStjUnion,
  CsStjUnknown,
} from './CsStjScalars.ts'

/**
 * Where a schema renders. C# writes a schema in two ways:
 *
 * - where a type is written (a property, a type argument), it is the name
 *   of the type, with `?` where the value can be absent;
 * - where it is declared, it is what follows the head of the declaration:
 *   the body of a record or of an enum. `declares` is the name of the
 *   type. Only an object with properties and a string with an `enum` have
 *   a declaration (`isSupported` of the entry).
 */
type Position = {
  /** The name of the type that the schema is the declaration of, or `nothing` where a type is written. */
  declares: Maybe<string>
}

/**
 * The router for one position. It is the one place where the type of a
 * schema chooses its producer.
 *
 * `toCsStjValue({ declares: new Present('Order') })` is the router for a schema as the
 * value of the declaration of `Order`.
 */
export const toCsStjValue = ({ declares }: Position): SchemaToValueFn =>
(
  { schema: schemaNode, destinationPath, required, context },
) => {
  // TypeScript does not narrow a type parameter by discriminant, so the
  // schema is widened to the union that the switch narrows.
  const schema: SchemaType = schemaNode

  const modifiers: Modifiers = {
    // `undefined` is a caller that does not say it: the value can be absent.
    required,
    nullable: 'nullable' in schema ? schema.nullable : false,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: GENERATOR_ID })

  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref': {
      const target = context.resolveSchemaRefOnce(schema)

      // A component that is a model is written as its name. A model is a
      // component with a declaration, as `isSupported` of the entry says.
      if (toIdentifierType(target) !== undefined) {
        return new CsStjRef({
          context,
          destinationPath,
          ref: schema,
          modifiers,
        })
      }

      // A component that is no model is its own type at each use, with
      // what this use adds next to its `$ref` (`nullable`).
      return toCsStjType({
        schema: schema.hasSiblings() ? target.clone(schema) : target,
        destinationPath,
        required,
        context,
      })
    }
    case 'array':
      return new CsStjArray({
        context,
        destinationPath,
        schema,
        modifiers,
        generatorKey,
      })
    case 'object':
      return declares
        .map((typeName) =>
          new CsStjRecord({
            context,
            destinationPath,
            objectSchema: schema,
            typeName,
            generatorKey,
          })
        )
        .valueOrElse(() => {
          // A map is no model, so a `$ref` to one renders it here.
          if (toIdentifierType(schema) === 'record') {
            throw new Error(
              `${schema.stackTrail.toSchemaPointer()} is an object with properties where a type is written, which gen-csharp-stj cannot render: C# can only name a record there. The parser makes each object of the document a component, so such a position has a $ref.`,
            )
          }

          return new CsStjObject({
            context,
            destinationPath,
            objectSchema: schema,
            modifiers,
            generatorKey,
          })
        })
    case 'union':
      return new CsStjUnion({
        context,
        destinationPath,
        discriminator: schema.discriminator,
        modifiers,
        generatorKey,
        schema,
      })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-csharp-stj cannot render: C# has no intersection of types. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return declares
        .map((typeName) =>
          new CsStjEnum({
            context,
            destinationPath,
            schema,
            modifiers,
            typeName,
            generatorKey,
          })
        )
        .valueOrElse(() =>
          new CsStjString({
            context,
            destinationPath,
            schema,
            modifiers,
            generatorKey,
          })
        )
    case 'number':
      return new CsStjNumber({
        context,
        destinationPath,
        schema,
        modifiers,
        generatorKey,
      })
    case 'integer':
      return new CsStjInteger({
        context,
        destinationPath,
        schema,
        modifiers,
        generatorKey,
      })
    case 'boolean':
      return new CsStjBoolean({
        context,
        destinationPath,
        schema,
        modifiers,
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
export const toCsStjType: SchemaToValueFn = toCsStjValue({ declares: nothing })
