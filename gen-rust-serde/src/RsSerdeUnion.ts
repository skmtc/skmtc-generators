import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { RsAttribute } from '@skmtc/lang-rust/RsAttribute'
import { RsEnum, RsTupleVariant } from '@skmtc/lang-rust/RsEnum'
import { RsNameScope } from '@skmtc/lang-rust/RsNameScope'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import type { RsTraitImpl } from '@skmtc/lang-rust/RsTraitImpl'
import { toVariantName } from './base.ts'
import { toRsSerdeType } from './RsSerde.ts'
import { RsSerdeDerive, VALUE_TRAITS } from './RsSerdeDerive.ts'
import { RsSerdeDerivedDecode, RsSerdeTagDecode } from './RsSerdeUnionDecode.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RsSerdeUnionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  unionSchema: OasUnion
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A `oneOf` or an `anyOf` where it is declared: what follows
 * `pub enum Pet `.
 */
export class RsSerdeDeclaredUnion extends RsSnippet {
  type = 'union' as const
  members: TypeSystemValue[]
  // The TypeSystemUnion contract that peers read.
  discriminator: Maybe<string>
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

    this.discriminator = unionSchema.discriminator
      .map(({ propertyName }) => propertyName)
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
  destinationPath: WorkspacePath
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
 *   that takes it (`RsSerdeDerivedDecode`).
 * - With a `discriminator`, the value of the property names the variant
 *   (`RsSerdeTagDecode`). The property is a `String` in each member, so
 *   any member would take the value of another.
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

    // Two members can give one name: two arrays are both `Array`.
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

    const decode = discriminator
      .map((tag) => new RsSerdeTagDecode({ discriminator: tag, variants: this.variants }))
      .valueOrElse(() => new RsSerdeDerivedDecode())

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
  destinationPath: WorkspacePath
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

    this.variant = new RsTupleVariant({ name, type: this.type, description: nothing })
  }

  override toString(): string {
    return `${this.variant}`
  }
}
