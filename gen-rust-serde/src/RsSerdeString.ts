import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasString } from '@skmtc/core/OasString'
import { createEnum } from '@skmtc/lang-rust/createIdentifier'
import { defineAndRegister } from '@skmtc/lang-rust/register'
import { RsAttribute, RsNameValue } from '@skmtc/lang-rust/RsAttribute'
import { RsEnum, RsUnitVariant } from '@skmtc/lang-rust/RsEnum'
import { rust } from '@skmtc/lang-rust/RsLang'
import { RsNameScope } from '@skmtc/lang-rust/RsNameScope'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import { RsOption } from '@skmtc/lang-rust/RsType'
import { toInlineEnumName, toVariantName } from './base.ts'
import { ENUM_TRAITS, RsSerdeDerive } from './RsSerdeDerive.ts'
import { StringEnum } from './StringEnum.ts'

type RsSerdeStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: string
  generatorKey: GeneratorKey
}

/**
 * A string where a type is written: `String`, or `Option<String>` where it
 * can be absent. Every format is a `String`: serde has no type of its own
 * for a date or a UUID.
 *
 * A string with an `enum` is a Rust enum, which a type position can only
 * name. The parser makes an `enum` of two values or more a component, so
 * such a position has a `$ref`. An `enum` of one value stays here:
 * `RsSerdeInlineEnum` declares its enum in the file, and gives the name.
 */
export class RsSerdeString extends RsSnippet {
  type = 'string' as const
  stringSchema: OasString
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  modifiers: Modifiers
  annotation: RsOption

  constructor(
    { context, stringSchema, generatorKey, destinationPath, modifiers }: RsSerdeStringArgs,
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

    const { values, isEmpty } = new StringEnum(stringSchema)

    this.annotation = new RsOption({
      type: isEmpty
        ? 'String'
        : new RsSerdeInlineEnum({ context, generatorKey, destinationPath, stringSchema, values }),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/**
 * A string where it is declared: what follows `pub enum OrderStatus `, or
 * `pub type Name = `.
 *
 * With an `enum` it is the body of a Rust enum. Any other string is
 * `String`. `toIdentifierType` in `base.ts` gives the definition its kind
 * by the same rule: an enum, or an alias.
 */
export class RsSerdeDeclaredString extends RsSnippet {
  type = 'string' as const
  stringSchema: OasString
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  modifiers: Modifiers
  // The attributes above the declaration: the projection reads them here.
  attributes: RsSerdeEnum['attributes']
  value: RsSerdeEnum | 'String'

  constructor(
    { context, stringSchema, generatorKey, destinationPath, modifiers }: RsSerdeStringArgs,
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

    const { values, isEmpty } = new StringEnum(stringSchema)

    const declared = isEmpty
      ? undefined
      : new RsSerdeEnum({ context, generatorKey, destinationPath, stringSchema, values })

    this.attributes = declared?.attributes ?? []
    this.value = declared ?? 'String'
  }

  override toString(): string {
    return `${this.value}`
  }
}

type RsSerdeEnumArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  destinationPath: string
  stringSchema: OasString
  values: string[]
}

/**
 * A string with an `enum`, as a Rust enum is declared: the `derive` above
 * `pub enum OrderStatus `, and a variant for each value.
 *
 * ```rust
 * #[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
 * pub enum OrderStatus {
 *     #[serde(rename = "pending")]
 *     Pending,
 *     #[serde(rename = "in-transit")]
 *     InTransit,
 * }
 * ```
 *
 * serde refuses a value that is not a variant.
 */
export class RsSerdeEnum extends RsSnippet {
  // The comment and the attributes above the declaration: Rust's
  // definition reads them here.
  description: Maybe<string>
  attributes: RsSerdeDerive[]
  variants: RsSerdeEnumVariant[]
  value: RsEnum

  constructor(
    { context, generatorKey, destinationPath, stringSchema, values }: RsSerdeEnumArgs,
  ) {
    super({ context, generatorKey, stackTrail: stringSchema.stackTrail.clone() })

    this.description = stringSchema.description

    this.attributes = [
      new RsSerdeDerive({ context, destinationPath, traits: ENUM_TRAITS }),
    ]

    // Two values can give one name: `+1` and `-1` both give `X1`.
    const names = new RsNameScope()

    this.variants = values.map((value) =>
      new RsSerdeEnumVariant({ name: names.claim(toVariantName(value)), value })
    )

    this.value = new RsEnum(this.variants)
  }

  override toString(): string {
    return `${this.value}`
  }
}

/**
 * A string with an `enum`, where a type is written: an enum that the
 * file declares, and its name.
 *
 * ```rust
 * pub struct Cat {
 *     pub kind: CatPropertiesKind,
 * }
 *
 * pub enum CatPropertiesKind {
 *     #[serde(rename = "cat")]
 *     Cat,
 * }
 * ```
 *
 * The name comes from the place of the string in the document, as the
 * parser names an `enum` of two values or more. So a second value in the
 * document does not change the name. serde refuses each other value, so
 * a union with no `discriminator` reads the member that has the value.
 */
class RsSerdeInlineEnum extends RsSnippet {
  name: string

  constructor(
    { context, generatorKey, destinationPath, stringSchema, values }: RsSerdeEnumArgs,
  ) {
    super({ context, generatorKey })

    const pointer = stringSchema.stackTrail.toSchemaPointer()
    const asked = toInlineEnumName(pointer)

    // A second walk of the string gets the declaration of the first. Two
    // places can ask for one name (`kind` and `Kind` are both `…Kind`), and
    // `claimInlineName` gives them one name. The second place then takes
    // the next name that is free or that is its own.
    const toName = (counter: number): string => {
      const name = context.claimInlineName({
        name: counter === 1 ? asked : `${asked}${counter}`,
        destinationPath,
        lang: rust,
      })

      const found = context.findDefinition({ name, exportPath: destinationPath })

      if (found === undefined) {
        defineAndRegister(context, {
          identifier: createEnum(name),
          value: new RsSerdeEnum({ context, generatorKey, destinationPath, stringSchema, values }),
          destinationPath,
        })

        return name
      }

      return found.value instanceof RsSerdeEnum &&
          found.value.stackTrail.toSchemaPointer() === pointer
        ? name
        : toName(counter + 1)
    }

    this.name = toName(1)
  }

  override toString(): string {
    return this.name
  }
}

type RsSerdeEnumVariantArgs = {
  /** The Rust name: from `toVariantName`, and unique in its enum. */
  name: string
  /** The value on the wire. */
  value: string
}

/** One value of an enum: its variant, with the value on the wire in the `serde` attribute. */
class RsSerdeEnumVariant {
  variant: RsUnitVariant

  constructor({ name, value }: RsSerdeEnumVariantArgs) {
    this.variant = new RsUnitVariant({
      name,
      attributes: [
        new RsAttribute({
          name: 'serde',
          arguments: [new RsNameValue({ name: 'rename', value })],
        }),
      ],
    })
  }

  toString(): string {
    return `${this.variant}`
  }
}
