import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasNumber } from '@skmtc/core/OasNumber'
import { TsSnippet } from '@skmtc/lang-typescript'
import { applyModifiers } from './applyModifiers.ts'

type TsNumberArgs = {
  context: GenerateContextType
  modifiers: Modifiers
  generatorKey: GeneratorKey
  schema: OasNumber
}

export class TsNumber extends TsSnippet {
  type = 'number' as const
  modifiers: Modifiers

  constructor({ context, modifiers, generatorKey, schema }: TsNumberArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
  }

  override toString(): string {
    return applyModifiers(`number`, this.modifiers)
  }
}
