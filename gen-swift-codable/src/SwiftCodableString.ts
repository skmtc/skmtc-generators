import { List } from '@skmtc/core/List'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasString } from '@skmtc/core/OasString'
import { createEnum } from '@skmtc/lang-swift/createIdentifier'
import { SwiftNameScope } from '@skmtc/lang-swift/SwiftNameScope'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import { SwiftStringCase } from '@skmtc/lang-swift/SwiftStringCase'
import { SwiftTypeBody } from '@skmtc/lang-swift/SwiftTypeBody'
import type { SwiftTypeScope } from '@skmtc/lang-swift/SwiftTypeScope'
import {
  ENUM_PROTOCOLS,
  FORMAT_TYPES,
  STRING_TYPE,
  toMemberName,
} from './base.ts'
import { EnumValues } from './EnumValues.ts'
import { SwiftCodableOptional } from './SwiftCodableOptional.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type SwiftCodableStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
  scope: SwiftTypeScope
}

/**
 * A string: `String`, the type of its format (`Date`, `Data`), or the
 * name of the enum of its values.
 *
 * A string with an `enum` is an enum, which a type position can only
 * name: `SwiftCodableInlineEnum` declares the enum in the scope and
 * gives its name. The scope of a model makes it the declaration of the
 * model. The parser makes an enum of two values or more a component, so
 * only an enum of one value comes to another scope. Inside a struct, the
 * scope declares it as a nested type: `Cat.Kind`.
 */
export class SwiftCodableString extends SwiftSnippet {
  type = 'string' as const
  stringSchema: OasString
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  modifiers: Modifiers
  annotation: SwiftCodableOptional

  constructor(
    { context, stringSchema, generatorKey, destinationPath, modifiers, scope }:
      SwiftCodableStringArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: stringSchema.stackTrail.clone(),
    })

    this.stringSchema = stringSchema
    this.format = stringSchema.format
    this.enums = stringSchema.enums
    this.modifiers = modifiers

    const values = new EnumValues(stringSchema)

    this.annotation = new SwiftCodableOptional({
      type: values.isEmpty
        ? new SwiftCodableFormat({
          context,
          destinationPath,
          format: stringSchema.format,
        })
        : new SwiftCodableInlineEnum({
          context,
          generatorKey,
          stringSchema,
          values,
          scope,
        }),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type SwiftCodableFormatArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  format: Maybe<string>
}

/**
 * The Swift type of a string with no enum: `Date` or `Data` for a format
 * that has a type, with its import, and `String` for any other.
 */
class SwiftCodableFormat extends SwiftSnippet {
  name: string

  constructor({ context, destinationPath, format }: SwiftCodableFormatArgs) {
    super({ context })

    const { name, imports } = format
      .map((format) => FORMAT_TYPES.get(format) ?? nothing)
      .valueOr(STRING_TYPE)

    this.name = name

    this.register({ imports, destinationPath })
  }

  override toString(): string {
    return this.name
  }
}

type SwiftCodableEnumArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  stringSchema: OasString
  values: EnumValues
}

/**
 * An enum, as it is declared: what follows `public enum OrderStatus`.
 *
 * ```swift
 * : String, Codable, Hashable, Sendable, CaseIterable {
 *     case pending
 *     case inProgress = "in_progress"
 * }
 * ```
 *
 * The enum has the values of the document only: `Codable` refuses a
 * value that has no case.
 */
class SwiftCodableEnum extends SwiftSnippet {
  body: SwiftTypeBody

  constructor(
    { context, generatorKey, stringSchema, values }: SwiftCodableEnumArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: stringSchema.stackTrail.clone(),
    })

    // Two values can give one name: `+1` and `-1`.
    const names = new SwiftNameScope()

    this.body = new SwiftTypeBody({
      inherits: ENUM_PROTOCOLS,
      members: [
        new List(
          values.values.map((value) =>
            new SwiftStringCase({
              name: names.claim(toMemberName(value)),
              value,
            })
          ), '\n',
        ),
      ],
    })
  }

  override toString(): string {
    return `${this.body}`
  }
}

type SwiftCodableInlineEnumArgs = SwiftCodableEnumArgs & {
  scope: SwiftTypeScope
}

/** A string with an `enum`: an enum that the scope declares, and its name. */
class SwiftCodableInlineEnum extends SwiftSnippet {
  name: string

  constructor(
    { context, generatorKey, stringSchema, values, scope }:
      SwiftCodableInlineEnumArgs,
  ) {
    super({ context, generatorKey })

    this.name = scope.declare({
      createIdentifier: createEnum,
      value: new SwiftCodableEnum({
        context,
        generatorKey,
        stringSchema,
        values,
      }),
    })
  }

  override toString(): string {
    return this.name
  }
}
