import { List } from '@skmtc/core/List'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasString } from '@skmtc/core/OasString'
import type { Stringable } from '@skmtc/core/Stringable'
import { RubyArray } from '@skmtc/lang-ruby/RubyArray'
import { RubyBody } from '@skmtc/lang-ruby/RubyBody'
import { RubyTopConstant } from '@skmtc/lang-ruby/RubyConstant'
import {
  RubyAssignment,
  RubyGuarded,
  RubyInlineArguments,
  RubySend,
} from '@skmtc/lang-ruby/RubyExpression'
import { RubyName } from '@skmtc/lang-ruby/RubyName'
import { RubyNameScope } from '@skmtc/lang-ruby/RubyNameScope'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RubyYardNilable } from '@skmtc/lang-ruby/RubyYard'
import { toStringLiteral } from '@skmtc/lang-ruby/toStringLiteral'
import {
  ALL,
  FORMAT_TYPES,
  type FormatType,
  type RubyDataSubject,
} from './base.ts'
import { RubyDataPresence } from './RubyDataConversion.ts'
import { RubyDataPlain } from './RubyDataScalars.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RubyDataStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
  subject: RubyDataSubject
}

/**
 * A string where a value is written: `String`, or the class of its
 * format (`Time`, `Date`).
 *
 * The parser makes an enum of two values or more a component, which is
 * a module of constants ({@link RubyDataEnum}). An enum of one value
 * stays here, and is a `String`.
 */
export class RubyDataString extends RubySnippet {
  type = 'string' as const
  stringSchema: OasString
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  modifiers: Modifiers
  value: RubyDataFormat | RubyDataPlain
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    {
      context,
      stringSchema,
      generatorKey,
      destinationPath,
      modifiers,
      subject,
    }: RubyDataStringArgs,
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

    // A format that Ruby has no class for stays a `String`.
    this.value = this.format
      .map((format) => FORMAT_TYPES.get(format) ?? nothing)
      .map((format) =>
        new RubyDataFormat({
          context,
          destinationPath,
          format,
          modifiers,
          subject,
        })
      )
      .valueOr(
        new RubyDataPlain({ context, modifiers, subject, name: 'String' }),
      )

    this.decode = this.value.decode
    this.encode = this.value.encode
    this.converts = this.value.converts
  }

  override toString(): string {
    return `${this.value}`
  }
}

type RubyDataFormatArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  format: FormatType
  modifiers: Modifiers
  subject: RubyDataSubject
}

/**
 * A string with a format that Ruby has a class for: `Time`, `Date`. It
 * registers the library that reads and writes ISO 8601.
 *
 * ```ruby
 * hash["placedAt"] && ::Time.iso8601(hash["placedAt"])
 * placed_at&.iso8601(6)
 * ```
 */
class RubyDataFormat extends RubySnippet {
  yard: RubyYardNilable
  decode: RubyGuarded
  encode: RubySend
  converts = true

  constructor(
    { context, destinationPath, format, modifiers, subject }:
      RubyDataFormatArgs,
  ) {
    super({ context })

    const { nilable } = new RubyDataPresence(modifiers)

    this.yard = new RubyYardNilable({ type: format.name, nilable })

    this.decode = new RubyGuarded({
      subject: subject.json,
      nilable,
      value: new RubySend({
        subject: new RubyTopConstant(format.name),
        method: format.decode,
        arguments: new Present(new RubyInlineArguments([subject.json])),
      }),
    })

    this.encode = new RubySend({
      subject: subject.ruby,
      nilable,
      method: format.encode,
      arguments: format.digits.map((digits) => new RubyInlineArguments([digits])),
    })

    this.register({ imports: [format.library], destinationPath })
  }

  override toString(): string {
    return `${this.yard}`
  }
}

type RubyDataEnumArgs = {
  context: GenerateContextType
  stringSchema: OasString
  generatorKey: GeneratorKey
}

/**
 * An enum, as its module is declared: what follows `module OrderStatus`.
 *
 * ```ruby
 * module OrderStatus
 *   PENDING = "pending"
 *   SHIPPED = "shipped"
 *
 *   ALL = [
 *     PENDING,
 *     SHIPPED
 *   ].freeze
 * end
 * ```
 *
 * A member with this enum holds the string, so a value that the API adds
 * later is read with no error.
 */
export class RubyDataEnum extends RubySnippet {
  // The four fields below are the contract of a string in core's type
  // system, which the engine asks of a value that it declares.
  type = 'string' as const
  modifiers: Modifiers = { required: true, nullable: false }
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  // The comment above the declaration: Ruby's definition reads it here.
  description: Maybe<string>
  constants: List<RubyDataEnumConstant>
  /** The constant that holds every value. */
  all: RubyAssignment
  body: RubyBody

  constructor({ context, stringSchema, generatorKey }: RubyDataEnumArgs) {
    super({
      context,
      generatorKey,
      stackTrail: stringSchema.stackTrail.clone(),
    })

    this.description = stringSchema.description
    this.format = stringSchema.format
    this.enums = stringSchema.enums

    // Two values can give one name: `+1` and `-1`. A value `all` cannot
    // have the name of the constant that holds every value.
    const names = new RubyNameScope([ALL])

    const constants = this.enums.map((enums: Array<string | null>) =>
      enums
        // `null` is a member of an OpenAPI 3.1 enum. It is not a string.
        .filter((value) => value !== null)
        .map((value) =>
          new RubyDataEnumConstant({
            name: names.claim(new RubyName(value).toScreaming()),
            value,
          })
        )
    ).valueOr([])

    this.constants = new List(constants, '\n')

    this.all = new RubyAssignment({
      target: ALL,
      value: new RubySend({
        subject: new RubyArray(constants.map(({ name }) => name)),
        method: 'freeze',
        arguments: nothing,
      }),
    })

    this.body = new RubyBody([this.constants, this.all])
  }

  override toString(): string {
    return `${this.body}`
  }
}

type RubyDataEnumConstantArgs = {
  name: string
  value: string
}

/** One value of an enum: `PENDING = "pending"`. */
class RubyDataEnumConstant {
  name: string
  value: string

  constructor({ name, value }: RubyDataEnumConstantArgs) {
    this.name = name
    this.value = value
  }

  toString(): string {
    return `${this.name} = ${toStringLiteral(this.value)}`
  }
}
