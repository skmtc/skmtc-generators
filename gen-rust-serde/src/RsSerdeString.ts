import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasString } from '@skmtc/core/OasString'
import type { SchemaToValueFn } from '@skmtc/core/TypeSystem'
import { createEnum } from '@skmtc/lang-rust/createIdentifier'
import { RsAttribute, RsNameValue } from '@skmtc/lang-rust/RsAttribute'
import { RsEnum, RsUnitVariant } from '@skmtc/lang-rust/RsEnum'
import { RsNameScope } from '@skmtc/lang-rust/RsNameScope'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import { RsOption } from '@skmtc/lang-rust/RsType'
import { RsSerdeBase, toInlineEnumName, toVariantName } from './base.ts'
import { toRsSerdeDeclaration } from './RsSerde.ts'
import { ENUM_TRAITS, RsSerdeDerive } from './RsSerdeDerive.ts'
import { StringEnum } from './StringEnum.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RsSerdeStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: WorkspacePath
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

    const { isEmpty } = new StringEnum(stringSchema)

    this.annotation = new RsOption({
      type: isEmpty
        ? 'String'
        : new RsSerdeInlineEnum({ context, destinationPath, stringSchema }),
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
  // The comment and the attributes above the declaration: the projection
  // and Rust's definition read them here.
  description: Maybe<string>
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

    const declared: Maybe<RsSerdeEnum> = isEmpty
      ? nothing
      : new Present(
        new RsSerdeEnum({ context, generatorKey, destinationPath, stringSchema, values }),
      )

    this.description = stringSchema.description
    this.attributes = declared.map(({ attributes }) => attributes).valueOr([])
    this.value = declared.valueOr('String')
  }

  override toString(): string {
    return `${this.value}`
  }
}

type RsSerdeEnumArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  destinationPath: WorkspacePath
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
  attributes: RsSerdeDerive[]
  variants: RsSerdeEnumVariant[]
  value: RsEnum

  constructor(
    { context, generatorKey, destinationPath, stringSchema, values }: RsSerdeEnumArgs,
  ) {
    super({ context, generatorKey, stackTrail: stringSchema.stackTrail.clone() })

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
 * The enum of an inline string, as `insert` declares it in the file that
 * has the string. The router is read when it is called: it imports this
 * file.
 */
class RsSerdeInlineEnumModel extends RsSerdeBase {
  static schemaToValueFn: SchemaToValueFn = (args) => toRsSerdeDeclaration(args)

  static createIdentifier = createEnum
}

type RsSerdeInlineEnumArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  stringSchema: OasString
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

  constructor({ context, destinationPath, stringSchema }: RsSerdeInlineEnumArgs) {
    super({ context })

    const pointer = stringSchema.stackTrail.toSchemaPointer()
    const asked = toInlineEnumName(pointer)

    // `insert` declares the enum once, and a second walk of the string gets
    // that one. Two places can ask for one name (`kind` and `Kind` are both
    // `…Kind`), and the second then gets the enum of the first. So it takes
    // the next name that is free or that is its own.
    const toName = (counter: number): string => {
      const inserted = context.insert({
        projection: RsSerdeInlineEnumModel,
        schema: stringSchema,
        name: counter === 1 ? asked : `${asked}${counter}`,
        destinationPath,
      })

      const value = inserted.toValue()

      return value instanceof RsSerdeDeclaredString &&
          value.stackTrail.toSchemaPointer() === pointer
        ? inserted.toName()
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
      description: nothing,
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
