import { TsSnippet } from '@skmtc/lang-typescript'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toTsValue } from './Ts.ts'
import { applyModifiers } from './applyModifiers.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type TsUnionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasUnion
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

export class TsUnion extends TsSnippet {
  type = 'union' as const
  members: TypeSystemValue[]
  /** Kept for the `TypeSystemUnion` contract of core; not rendered. */
  discriminator: Maybe<string>
  modifiers: Modifiers

  constructor({
    context,
    generatorKey,
    destinationPath,
    modifiers,
    schema
  }: TsUnionArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.members = schema.members.map(member => {
      return toTsValue({
        destinationPath,
        schema: member,
        required: true,
        context
      })
    })

    this.discriminator = schema.discriminator.map(({ propertyName }) => propertyName)
    this.modifiers = modifiers
  }

  override toString(): string {
    const members = this.members.map(member => `${member}`).join(' | ')

    return applyModifiers(members, this.modifiers)
  }
}
