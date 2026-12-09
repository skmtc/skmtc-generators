import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createEnum } from '@skmtc/lang-rust/createIdentifier'
import { RsAttribute } from '@skmtc/lang-rust/RsAttribute'
import { RsEnum, RsTupleVariant } from '@skmtc/lang-rust/RsEnum'
import { RsNameScope } from '@skmtc/lang-rust/RsNameScope'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import type { RsTraitImpl } from '@skmtc/lang-rust/RsTraitImpl'
import { toVariantName } from './base.ts'
import { toRsSerdeType } from './RsSerde.ts'
import { RsSerdeDerive, VALUE_TRAITS } from './RsSerdeDerive.ts'
import { RsSerdeInline } from './RsSerdeInline.ts'
import { RsSerdeDerivedDecode, RsSerdeTagDecode } from './RsSerdeUnionDecode.ts'

type RsSerdeUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  unionSchema: OasUnion
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A `oneOf` or an `anyOf` where a type is written. A union is a Rust
 * enum, which a type position can only name: `RsSerdeInline` declares it
 * beside the definition that uses it.
 */
export class RsSerdeUnion extends RsSnippet {
  type = 'union' as const
  // The two fields of the TypeSystemUnion contract that peers read.
  members: TypeSystemValue[]
  discriminator: string | undefined
  modifiers: Modifiers
  name: RsSerdeInline

  constructor(
    { context, generatorKey, destinationPath, unionSchema, modifiers }: RsSerdeUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: unionSchema.stackTrail.clone() })

    this.discriminator = unionSchema.discriminator?.propertyName
    this.modifiers = modifiers

    const union = new RsSerdeUnionEnum({ context, generatorKey, destinationPath, unionSchema })

    this.members = union.members

    this.name = new RsSerdeInline({
      context,
      generatorKey,
      destinationPath,
      stackTrail: unionSchema.stackTrail,
      createIdentifier: createEnum,
      value: union,
      modifiers,
    })
  }

  override toString(): string {
    return `${this.name}`
  }
}

/**
 * A `oneOf` or an `anyOf` where it is declared: what follows
 * `pub enum Pet `.
 */
export class RsSerdeDeclaredUnion extends RsSnippet {
  type = 'union' as const
  members: TypeSystemValue[]
  discriminator: string | undefined
  modifiers: Modifiers
  // The attributes above the declaration and the blocks after it: the
  // projection reads them here.
  attributes: RsSerdeUnionEnum['attributes']
  implementations: RsSerdeUnionEnum['implementations']
  value: RsSerdeUnionEnum

  constructor(
    { context, generatorKey, destinationPath, unionSchema, modifiers }: RsSerdeUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: unionSchema.stackTrail.clone() })

    this.discriminator = unionSchema.discriminator?.propertyName
    this.modifiers = modifiers

    this.value = new RsSerdeUnionEnum({ context, generatorKey, destinationPath, unionSchema })

    this.members = this.value.members
    this.attributes = this.value.attributes
    this.implementations = this.value.implementations
  }

  override toString(): string {
    return `${this.value}`
  }
}

type RsSerdeUnionEnumArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  destinationPath: string
  unionSchema: OasUnion
}

/**
 * A union, as a Rust enum is declared: the attributes above
 * `pub enum Pet `, a variant for each member, and how a value is read.
 *
 * ```rust
 * #[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
 * #[serde(untagged)]
 * pub enum Pet {
 *     Cat(Cat),
 *     Dog(Dog),
 * }
 * ```
 *
 * `untagged` is the form of JSON that OpenAPI has: the value of a member,
 * with nothing around it. The union chooses here, once, how serde reads a
 * value:
 *
 * - With no `discriminator`, serde reads the JSON into the first variant
 *   that takes it (`RsSerdeDerivedDecode`). The same serves a union whose
 *   members each allow only their own values for the discriminator
 *   (`isDiscriminable`): the type of that field refuses the value of
 *   another member, so the first variant that takes the JSON is the right
 *   one.
 * - With a `discriminator` that is a plain string in a member, any member
 *   would take any value. The value of the property then names the
 *   variant (`RsSerdeTagDecode`).
 */
export class RsSerdeUnionEnum extends RsSnippet {
  // The comment and the attributes above the declaration, and the blocks
  // after it: Rust's definition reads them here.
  description: Maybe<string>
  attributes: (RsSerdeDerive | RsAttribute)[]
  implementations: RsTraitImpl[]
  variants: RsSerdeUnionVariant[]
  members: TypeSystemValue[]
  value: RsEnum

  constructor(
    { context, generatorKey, destinationPath, unionSchema }: RsSerdeUnionEnumArgs,
  ) {
    super({ context, generatorKey, stackTrail: unionSchema.stackTrail.clone() })

    const { discriminator, members } = unionSchema

    this.description = unionSchema.description

    // Two members can give one name: two inline objects are both `Object`.
    const names = new RsNameScope()

    this.variants = members.map((member) =>
      new RsSerdeUnionVariant({
        context,
        destinationPath,
        member,
        // A member that is a `$ref` has the name of its component, and
        // any other member the name of its type.
        name: names.claim(toVariantName(member.isRef() ? member.refName : member.type)),
      })
    )

    const decode = discriminator === undefined || unionSchema.isDiscriminable()
      ? new RsSerdeDerivedDecode()
      : new RsSerdeTagDecode({ discriminator, variants: this.variants })

    this.attributes = [
      new RsSerdeDerive({
        context,
        destinationPath,
        traits: VALUE_TRAITS,
        serdeTraits: decode.serdeTraits,
      }),
      new RsAttribute({ name: 'serde', arguments: ['untagged'] }),
    ]

    this.implementations = decode.implementations

    this.members = this.variants.map((variant) => variant.type)

    this.value = new RsEnum(this.variants)
  }

  override toString(): string {
    return `${this.value}`
  }
}

type RsSerdeUnionVariantArgs = {
  context: GenerateContextType
  destinationPath: string
  member: OasSchema | OasRef<'schema'>
  name: string
}

/** One member of a union: the variant that holds its type. */
export class RsSerdeUnionVariant extends RsSnippet {
  name: string
  member: OasSchema | OasRef<'schema'>
  type: TypeSystemValue
  variant: RsTupleVariant

  constructor({ context, destinationPath, member, name }: RsSerdeUnionVariantArgs) {
    super({ context })

    this.name = name
    this.member = member

    this.type = toRsSerdeType({
      destinationPath,
      schema: member,
      required: true,
      context,
    })

    this.variant = new RsTupleVariant({ name, type: this.type })
  }

  override toString(): string {
    return `${this.variant}`
  }
}
