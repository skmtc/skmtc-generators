import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type {
  SchemaType,
  TypeSystemArgs,
  TypeSystemOutput,
} from '@skmtc/core/TypeSystem'
import type { SwiftTypeScope } from '@skmtc/lang-swift/SwiftTypeScope'
import { swiftCodableEntry } from './mod.ts'
import { SwiftCodableArray } from './SwiftCodableArray.ts'
import { SwiftCodableObject } from './SwiftCodableObject.ts'
import { SwiftCodableRef } from './SwiftCodableRef.ts'
import { SwiftCodableString } from './SwiftCodableString.ts'
import { SwiftCodableUnion } from './SwiftCodableUnion.ts'
import {
  SwiftCodableBoolean,
  SwiftCodableInteger,
  SwiftCodableNumber,
  SwiftCodableUnknown,
  SwiftCodableVoid,
} from './SwiftCodableScalars.ts'

/** Where a type is written, beside what `SchemaToValueFn` takes. */
export type SwiftCodablePlace = {
  /**
   * The scope that gives an object with properties or a string with an
   * `enum` a type of its own: the declaration of a model, a type inside
   * a struct, or a type in the file of a declaration.
   */
  scope: SwiftTypeScope
  /** Whether a struct stores the value in place, as the type of a property. Defaults to `false`. */
  stored?: boolean
}

/** The router of this generator: core's `SchemaToValueFn`, with the place of the type. */
export type SwiftCodableValueFn = <Schema extends SchemaType>(
  args: TypeSystemArgs<Schema> & SwiftCodablePlace,
) => TypeSystemOutput<Schema['type']>

/**
 * The router: the one place where the type of a schema chooses its
 * producer. It gives the Swift type of a schema as it is written in a
 * property, an array, a parameter or a result (`String`, `[Pet]`,
 * `Pet?`).
 *
 * Another generator reaches it through `SwiftCodableType`.
 */
export const toSwiftCodableValue: SwiftCodableValueFn = (
  {
    schema: schemaNode,
    destinationPath,
    required,
    context,
    scope,
    stored = false,
  },
) => {
  // TypeScript does not narrow a type parameter by discriminant, so the
  // schema is widened to the union that the switch narrows.
  const schema: SchemaType = schemaNode

  const modifiers: Modifiers = {
    // `undefined` is a caller that does not say it: the value can be absent.
    required,
    nullable: 'nullable' in schema && schema.nullable,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: swiftCodableEntry.id })

  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref':
      return new SwiftCodableRef({
        context,
        destinationPath,
        ref: schema,
        modifiers,
        stored,
      })
    case 'array':
      return new SwiftCodableArray({
        context,
        destinationPath,
        modifiers,
        schema,
        generatorKey,
        scope,
      })
    case 'object':
      return new SwiftCodableObject({
        context,
        destinationPath,
        objectSchema: schema,
        modifiers,
        generatorKey,
        scope,
      })
    case 'union':
      return new SwiftCodableUnion({
        context,
        destinationPath,
        schema,
        modifiers,
        generatorKey,
        scope,
      })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-swift-codable cannot render: Swift has no intersection of types. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return new SwiftCodableString({
        context,
        stringSchema: schema,
        modifiers,
        destinationPath,
        generatorKey,
        scope,
      })
    case 'number':
      return new SwiftCodableNumber({
        context,
        schema,
        modifiers,
        generatorKey,
      })
    case 'integer':
      return new SwiftCodableInteger({
        context,
        schema,
        modifiers,
        generatorKey,
      })
    case 'boolean':
      return new SwiftCodableBoolean({
        context,
        schema,
        modifiers,
        generatorKey,
      })
    case 'void':
      return new SwiftCodableVoid({ context, generatorKey })
    case 'unknown':
      return new SwiftCodableUnknown({
        context,
        generatorKey,
        modifiers,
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
