import type { Stringable } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasString } from '@skmtc/core/oas'
import { RubyBody } from '@skmtc/lang-ruby/RubyBody'
import { RubyNameScope } from '@skmtc/lang-ruby/RubyNameScope'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { toStringLiteral } from '@skmtc/lang-ruby/toStringLiteral'
import {
  FORMAT_TYPES,
  type FormatType,
  type RubyDataSubject,
  toConstantName,
} from './base.ts'
import {
  RubyDataCall,
  RubyDataNil,
  RubyDataPresence,
  RubyDataSend,
} from './RubyDataConversion.ts'
import { RubyDataPlain } from './RubyDataScalars.ts'

type RubyDataStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: string
  generatorKey: GeneratorKey
  subject: RubyDataSubject
}

/**
 * A string where a value is written: `String`, or the class of its
 * format (`Time`, `Date`).
 *
 * An enum is a `String` here: its values are the constants of a module,
 * which a component that is an enum declares ({@link RubyDataEnum}).
 */
export class RubyDataString extends RubySnippet {
  type = 'string' as const
  stringSchema: OasString
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: string | undefined
  enums: string[] | (string | null)[] | undefined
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

    const format = FORMAT_TYPES.get(stringSchema.format ?? '')

    this.value = format === undefined
      ? new RubyDataPlain({ context, modifiers, subject, name: 'String' })
      : new RubyDataFormat({
        context,
        destinationPath,
        format,
        modifiers,
        subject,
      })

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
  destinationPath: string
  format: FormatType
  modifiers: Modifiers
  subject: RubyDataSubject
}

/**
 * A string with a format that Ruby has a class for: `Time`, `Date`. It
 * registers the library that reads and writes ISO 8601.
 */
class RubyDataFormat extends RubySnippet {
  name: string
  nil: RubyDataNil
  decode: RubyDataCall
  encode: RubyDataSend
  converts = true

  constructor(
    { context, destinationPath, format, modifiers, subject }:
      RubyDataFormatArgs,
  ) {
    super({ context })

    const presence = new RubyDataPresence(modifiers)

    this.name = format.name
    this.nil = new RubyDataNil(presence)

    this.decode = new RubyDataCall({
      receiver: format.name,
      method: format.decode,
      subject: subject.json,
      presence,
    })

    this.encode = new RubyDataSend({
      subject: subject.ruby,
      method: format.encode,
      presence,
    })

    this.register({ imports: [format.library], destinationPath })
  }

  override toString(): string {
    return `${this.name}${this.nil}`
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
 * end
 * ```
 *
 * A member with this enum is a `String`, so a value that the API adds
 * later is read with no error.
 */
export class RubyDataEnum extends RubySnippet {
  // The comment above the declaration: Ruby's definition reads it here.
  description: string | undefined
  body: RubyBody

  constructor({ context, stringSchema, generatorKey }: RubyDataEnumArgs) {
    super({
      context,
      generatorKey,
      stackTrail: stringSchema.stackTrail.clone(),
    })

    this.description = stringSchema.description

    // Two values can give one name: `+1` and `-1`.
    const names = new RubyNameScope()

    this.body = new RubyBody(
      (stringSchema.enums ?? [])
        // `null` is a member of an OpenAPI 3.1 enum. It is not a string.
        .filter((value) => value !== null)
        .map((value) =>
          new RubyDataEnumConstant({
            name: names.claim(toConstantName(value)),
            value,
          })
        ),
      { separator: '\n' },
    )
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
