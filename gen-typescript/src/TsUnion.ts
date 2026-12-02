import { TsSnippet } from '@skmtc/lang-typescript'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasRef } from '@skmtc/core/OasRef'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toTsValue } from './Ts.ts'
import { applyModifiers } from './applyModifiers.ts'

type TsUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  members: (OasSchema | OasRef<'schema'>)[]
  /** The originating union schema node — for fine-grained attribution. */
  schema?: OasSchema | OasRef<'schema'>
  discriminator?: OasDiscriminator
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

export class TsUnion extends TsSnippet {
  type = 'union' as const
  members: TypeSystemValue[]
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
  }: TsUnionArgs) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.members = members.map(member => {
      return toTsValue({
        destinationPath,
        schema: member,
        required: true,
        context
      })
    })

    this.discriminator = discriminator?.propertyName
    this.modifiers = modifiers
  }

  override toString(): string {
    const members = this.members.map(member => `${member}`).join(' | ')

    return applyModifiers(members, this.modifiers)
  }
}
