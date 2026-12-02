import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasString } from '@skmtc/core/oas'
import { SwiftEnumCase } from '@skmtc/lang-swift/SwiftEnumCase'
import { SwiftList } from '@skmtc/lang-swift/SwiftList'
import { SwiftNameScope } from '@skmtc/lang-swift/SwiftNameScope'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import { SwiftTypeBody } from '@skmtc/lang-swift/SwiftTypeBody'
import { toStringLiteral } from '@skmtc/lang-swift/toStringLiteral'
import { FORMAT_TYPES, PROTOCOLS, toMemberName } from './base.ts'
import { EnumValues } from './EnumValues.ts'
import { SwiftCodableOptional } from './SwiftCodableOptional.ts'

type SwiftCodableStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: string
  generatorKey: GeneratorKey
}

/**
 * A string where a type is written: `String`, or the type of its format
 * (`Date`, `Data`).
 *
 * An inline enum is a `String`: its values have no type of their own to
 * be cases of. A component that is an enum has one: see
 * {@link SwiftCodableDeclaredString}.
 */
export class SwiftCodableString extends SwiftSnippet {
  type = 'string' as const
  stringSchema: OasString
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: string | undefined
  enums: string[] | (string | null)[] | undefined
  modifiers: Modifiers
  annotation: SwiftCodableOptional

  constructor(
    { context, stringSchema, generatorKey, destinationPath, modifiers }: SwiftCodableStringArgs,
  ) {
    super({ context, generatorKey, stackTrail: stringSchema.stackTrail.clone() })

    this.stringSchema = stringSchema
    this.format = stringSchema.format
    this.enums = stringSchema.enums
    this.modifiers = modifiers

    this.annotation = new SwiftCodableOptional({
      type: new SwiftCodableFormat({ context, destinationPath, format: stringSchema.format }),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/**
 * A string where it is declared: the value of a model's own definition.
 *
 * With an enum, it is the body of an enum. Any other string is the type
 * of its format, or `String`. `toIdentifierType` in `base.ts` gives the
 * definition its kind by the same rule: an enum, or a type alias.
 */
export class SwiftCodableDeclaredString extends SwiftSnippet {
  type = 'string' as const
  stringSchema: OasString
  format: string | undefined
  enums: string[] | (string | null)[] | undefined
  modifiers: Modifiers
  value: SwiftCodableFormat | SwiftCodableEnum

  constructor(
    { context, stringSchema, generatorKey, destinationPath, modifiers }: SwiftCodableStringArgs,
  ) {
    super({ context, generatorKey, stackTrail: stringSchema.stackTrail.clone() })

    this.stringSchema = stringSchema
    this.format = stringSchema.format
    this.enums = stringSchema.enums
    this.modifiers = modifiers

    const values = new EnumValues(stringSchema)

    this.value = values.isEmpty
      ? new SwiftCodableFormat({ context, destinationPath, format: stringSchema.format })
      : new SwiftCodableEnum({ context, generatorKey, stringSchema, values })
  }

  override toString(): string {
    return `${this.value}`
  }
}

type SwiftCodableFormatArgs = {
  context: GenerateContextType
  destinationPath: string
  format: string | undefined
}

/**
 * The Swift type of a string with no enum: `Date` or `Data` for a format
 * that has a type, with its import, and `String` for any other.
 */
class SwiftCodableFormat extends SwiftSnippet {
  name: string

  constructor({ context, destinationPath, format }: SwiftCodableFormatArgs) {
    super({ context })

    const { name, imports } = FORMAT_TYPES.get(format ?? '') ?? { name: 'String', imports: [] }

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
 *     case pending = "pending"
 *     case inProgress = "in_progress"
 * }
 * ```
 *
 * The enum has the values of the document only: `Codable` refuses a
 * value that has no case.
 */
class SwiftCodableEnum extends SwiftSnippet {
  body: SwiftTypeBody

  constructor({ context, generatorKey, stringSchema, values }: SwiftCodableEnumArgs) {
    super({ context, generatorKey, stackTrail: stringSchema.stackTrail.clone() })

    // Two values can give one name: `+1` and `-1`.
    const names = new SwiftNameScope()

    this.body = new SwiftTypeBody({
      inherits: ['String', ...PROTOCOLS, 'CaseIterable'],
      members: [
        SwiftList.toLines(
          values.values.map((value) =>
            new SwiftEnumCase({
              name: names.claim(toMemberName(value)),
              rawValue: toStringLiteral(value),
            })
          ),
        ),
      ],
    })
  }

  override toString(): string {
    return `${this.body}`
  }
}
