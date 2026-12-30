import {
  GoConstant,
  GoConstBlock,
  GoNameScope,
  GoSnippet,
  toStringLiteral,
} from '@skmtc/lang-go'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasString } from '@skmtc/core/OasString'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import { FORMAT_TYPES, toConstantName } from './base.ts'
import { GoJsonOptional } from './GoJsonOptional.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type GoJsonStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

/**
 * A string where a type is written: `string`, `*string` where it can be
 * absent, or the type of its format (`time.Time`, `*time.Time`, `[]byte`).
 *
 * An enum that is not a component is a `string`: its values have no type
 * of their own to be constants of. The parser leaves only an enum with
 * one value in place. A component that is an enum has a type: see
 * {@link GoJsonDeclaredString}.
 */
export class GoJsonString extends GoSnippet {
  type = 'string' as const
  stringSchema: OasString
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  modifiers: Modifiers
  annotation: GoJsonFormat | GoJsonOptional

  constructor(
    { context, stringSchema, generatorKey, destinationPath, modifiers }:
      GoJsonStringArgs,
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

    this.annotation = this.format
      .map((format) =>
        FORMAT_TYPES.has(format)
          ? new GoJsonFormat({ context, destinationPath, format, modifiers })
          : nothing
      )
      .valueOr(new GoJsonOptional({ type: 'string', modifiers }))
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type GoJsonDeclaredStringArgs = GoJsonStringArgs & {
  /** The name of the type that the declaration declares. */
  typeName: string
}

/**
 * A string where it is declared: what follows `type OrderStatus `.
 *
 * With an enum, it is `string` and a constant for each value. With a
 * format, it is the type of the format, which `toIdentifierType` in
 * `base.ts` declares as an alias. Any other string is `string`.
 */
export class GoJsonDeclaredString extends GoSnippet {
  type = 'string' as const
  stringSchema: OasString
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  modifiers: Modifiers
  value: GoJsonFormat | GoJsonEnum | 'string'

  constructor(
    {
      context,
      stringSchema,
      generatorKey,
      destinationPath,
      modifiers,
      typeName,
    }: GoJsonDeclaredStringArgs,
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

    // `null` is a member of an OpenAPI 3.1 enum. It is not a string.
    const values = this.enums
      .map((enums: (string | null)[]) =>
        enums.filter((value): value is string => value !== null)
      )
      .valueOr([])

    const text = values.length === 0 ? 'string' : new GoJsonEnum({ typeName, values })

    // The declared type is never a pointer: `null` is a fact of where it
    // is used.
    this.value = this.format
      .map((format) =>
        FORMAT_TYPES.has(format)
          ? new GoJsonFormat({
            context,
            destinationPath,
            format,
            modifiers: { required: true, nullable: false },
          })
          : nothing
      )
      .valueOr(text)
  }

  override toString(): string {
    return `${this.value}`
  }
}

type GoJsonFormatArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  format: string
  modifiers: Modifiers
}

/**
 * The Go type of a string format, with its import: `time.Time`,
 * `*time.Time` where it can be absent, or `[]byte`, which can be `nil`.
 */
class GoJsonFormat extends GoSnippet {
  type: GoJsonOptional | string

  constructor(
    { context, destinationPath, format, modifiers }: GoJsonFormatArgs,
  ) {
    super({ context })

    const { name, imports, nilable } = FORMAT_TYPES.get(format) ??
      { name: 'string', imports: [], nilable: false }

    this.type = nilable ? name : new GoJsonOptional({ type: name, modifiers })

    this.register({ imports, destinationPath })
  }

  override toString(): string {
    return `${this.type}`
  }
}

type GoJsonEnumArgs = {
  typeName: string
  values: string[]
}

/**
 * An enum, as its type is declared: `string`, and below the declaration a
 * constant for each value.
 *
 * ```go
 * type OrderStatus string
 *
 * // The values of OrderStatus.
 * const (
 * 	OrderStatusPending OrderStatus = "pending"
 * 	OrderStatusShipped OrderStatus = "shipped"
 * )
 * ```
 *
 * The type takes any string, so a value that the API adds later is read
 * with no error.
 */
class GoJsonEnum {
  constants: GoConstBlock

  constructor({ typeName, values }: GoJsonEnumArgs) {
    // Two values can give one name: `+1` and `-1`. A value with no letter
    // and no digit gives the name of the type itself, which is taken.
    const names = new GoNameScope([typeName])

    this.constants = new GoConstBlock({
      description: new Present(`The values of ${typeName}.`),
      constants: values.map((value) =>
        new GoConstant({
          name: names.claim(toConstantName(typeName, value)),
          type: typeName,
          value: toStringLiteral(value),
        })
      ),
    })
  }

  toString(): string {
    return `string

${this.constants}`
  }
}
