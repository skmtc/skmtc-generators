import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import type { BloodAttribute } from '@skmtc/lang-blood/BloodAttribute'
import { BloodBlock } from '@skmtc/lang-blood/BloodBlock'
import { BloodVariant } from '@skmtc/lang-blood/BloodMember'
import { BloodNameScope } from '@skmtc/lang-blood/BloodNameScope'
import { BloodSnippet } from '@skmtc/lang-blood/BloodSnippet'
import { BloodTraitImpl } from '@skmtc/lang-blood/BloodTraitImpl'
import { toVariantName } from './base.ts'
import { toBloodJsonType } from './BloodJson.ts'
import { UNION_DERIVE } from './BloodJsonDerive.ts'
import { BloodJsonUnionCodec } from './BloodJsonUnionCodec.ts'

type BloodJsonUnionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasUnion
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A `oneOf` or an `anyOf`, as it is declared: a variant for each member.
 *
 * ```blood
 * @derive(Eq, Show)
 * pub enum Decoration {
 *     Topper(Topper),
 *     Inscription(Inscription),
 * }
 *
 * impl std.Json for Decoration { … }
 * ```
 *
 * The JSON of a union in OpenAPI is the JSON of its member, with nothing
 * around it. The derive of `std.Json` has no such form, so the union has
 * its own `std.Json`: see `BloodJsonUnionCodec`.
 */
export class BloodJsonUnion extends BloodSnippet {
  type = 'union' as const
  // members and discriminator are a part of the TypeSystemUnion contract.
  members: TypeSystemValue[]
  discriminator: Maybe<string>
  modifiers: Modifiers
  // What stands above and after the declaration: Blood's definition reads
  // the two here.
  attributes: BloodAttribute[] = [UNION_DERIVE]
  implementations: BloodTraitImpl[]
  variants: BloodBlock

  constructor({ context, destinationPath, modifiers, schema, generatorKey }: BloodJsonUnionArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.discriminator = schema.discriminator
      .map(({ propertyName }) => propertyName)
    this.modifiers = modifiers

    // Two members can give one name: two arrays are both `Array`.
    const names = new BloodNameScope()

    const members = schema.members.map((member) =>
      new BloodJsonUnionMember({
        context,
        destinationPath,
        member,
        // A member that is a `$ref` has the name of its component, and any
        // other member the name of its type.
        name: names.claim(toVariantName(member.isRef() ? member.refName : member.type)),
      })
    )

    this.members = members.map(({ type }) => type)
    this.variants = new BloodBlock(members)

    this.implementations = [
      new BloodTraitImpl({
        trait: 'std.Json',
        body: new BloodJsonUnionCodec({ discriminator: schema.discriminator, members }),
      }),
    ]
  }

  override toString(): string {
    return `${this.variants}`
  }
}

type BloodJsonUnionMemberArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  member: OasSchema | OasRef<'schema'>
  name: string
}

/** One member of a union: the variant that holds its type. */
export class BloodJsonUnionMember extends BloodSnippet {
  name: string
  schema: OasSchema | OasRef<'schema'>
  type: TypeSystemValue
  variant: BloodVariant

  constructor({ context, destinationPath, member, name }: BloodJsonUnionMemberArgs) {
    super({ context })

    this.name = name
    this.schema = member
    this.type = toBloodJsonType({ context, destinationPath, schema: member, required: true })
    this.variant = new BloodVariant({ name, attribute: nothing, type: new Present(this.type) })
  }

  override toString(): string {
    return `${this.variant}`
  }
}
