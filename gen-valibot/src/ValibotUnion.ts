import { toStringLiteral, TsSnippet } from '@skmtc/lang-typescript'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import { toValibotValue } from './Valibot.ts'
import { applyModifiers } from './applyModifiers.ts'
import { isVariantOption } from './variant.ts'

type ValibotUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  members: (OasSchema | OasRef<'schema'>)[]
  /** The originating union schema node — for fine-grained attribution. */
  schema?: OasSchema | OasRef<'schema'>
  discriminator?: OasDiscriminator
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

export class ValibotUnion extends TsSnippet {
  type = 'union' as const
  members: TypeSystemValue[]
  /** The key `v.variant` switches on, when every member can be its option. */
  discriminator: string | undefined
  modifiers: Modifiers

  constructor({
    context,
    generatorKey,
    destinationPath,
    members,
    discriminator,
    modifiers,
    schema
  }: ValibotUnionArgs) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.members = members.map(member => {
      return toValibotValue({ destinationPath, schema: member, required: true, context })
    })

    // See `isVariantOption`. With a member valibot does not type as an
    // option, the union renders `v.union`, which accepts the same values.
    const key = discriminator?.propertyName

    this.discriminator =
      key !== undefined && this.members.every(member => isVariantOption(member, key)) ? key : undefined
    this.modifiers = modifiers

    this.register({ imports: { valibot: [{ '*': 'v' }] }, destinationPath })
  }

  override toString(): string {
    const members = this.members.map(member => `${member}`).join(', ')

    const content = this.discriminator
      ? `v.variant(${toStringLiteral(this.discriminator)}, [${members}])`
      : `v.union([${members}])`

    return applyModifiers(content, this.modifiers)
  }
}
