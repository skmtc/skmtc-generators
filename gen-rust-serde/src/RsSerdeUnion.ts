import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef, OasSchema, OasUnion } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createEnum } from '@skmtc/lang-rust/createIdentifier'
import { RsAttribute } from '@skmtc/lang-rust/RsAttribute'
import { RsEnum, RsTupleVariant } from '@skmtc/lang-rust/RsEnum'
import { RsNameScope } from '@skmtc/lang-rust/RsNameScope'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import { toVariantName } from './base.ts'
import { toRsSerdeType } from './RsSerde.ts'
import { RsSerdeDerive, VALUE_TRAITS } from './RsSerdeDerive.ts'
import { RsSerdeInline } from './RsSerdeInline.ts'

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

    const union = new RsSerdeUntagged({ context, generatorKey, destinationPath, unionSchema })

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
  // The attributes above the declaration: the projection reads them here.
  attributes: RsSerdeUntagged['attributes']
  value: RsSerdeUntagged

  constructor(
    { context, generatorKey, destinationPath, unionSchema, modifiers }: RsSerdeUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: unionSchema.stackTrail.clone() })

    this.discriminator = unionSchema.discriminator?.propertyName
    this.modifiers = modifiers

    this.value = new RsSerdeUntagged({ context, generatorKey, destinationPath, unionSchema })

    this.members = this.value.members
    this.attributes = this.value.attributes
  }

  override toString(): string {
    return `${this.value}`
  }
}

type RsSerdeUntaggedArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  destinationPath: string
  unionSchema: OasUnion
}

/**
 * A union, as a Rust enum is declared: the attributes above
 * `pub enum Pet `, and a variant for each member.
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
 * with nothing around it. serde reads the JSON into the first variant
 * that takes it, in the order of the document.
 */
export class RsSerdeUntagged extends RsSnippet {
  // The comment and the attributes above the declaration: Rust's
  // definition reads them here.
  description: string | undefined
  attributes: (RsSerdeDerive | RsAttribute)[]
  variants: RsSerdeUnionVariant[]
  members: TypeSystemValue[]
  value: RsEnum

  constructor(
    { context, generatorKey, destinationPath, unionSchema }: RsSerdeUntaggedArgs,
  ) {
    super({ context, generatorKey, stackTrail: unionSchema.stackTrail.clone() })

    this.description = unionSchema.description

    this.attributes = [
      new RsSerdeDerive({ context, destinationPath, traits: VALUE_TRAITS }),
      new RsAttribute({ name: 'serde', arguments: ['untagged'] }),
    ]

    // Two members can give one name: two inline objects are both `Object`.
    const names = new RsNameScope()

    this.variants = unionSchema.members.map((member) =>
      new RsSerdeUnionVariant({
        context,
        destinationPath,
        member,
        // A member that is a `$ref` has the name of its component, and
        // any other member the name of its type.
        name: names.claim(toVariantName(member.isRef() ? member.refName : member.type)),
      })
    )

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
  /** The Rust name: from `toVariantName`, and unique in its enum. */
  name: string
}

/** One member of a union: the variant that holds its type. */
class RsSerdeUnionVariant extends RsSnippet {
  type: TypeSystemValue
  variant: RsTupleVariant

  constructor({ context, destinationPath, member, name }: RsSerdeUnionVariantArgs) {
    super({ context })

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
