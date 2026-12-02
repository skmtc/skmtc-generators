import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { TsSnippet } from '@skmtc/lang-typescript'
import { applyModifiers } from './applyModifiers.ts'

type TsNumberArgs = {
  context: GenerateContextType
  modifiers: Modifiers
  generatorKey: GeneratorKey
  /** The originating number schema node — for fine-grained attribution. */
  schema?: OasSchema | OasRef<'schema'>
}

export class TsNumber extends TsSnippet {
  type = 'number' as const
  modifiers: Modifiers

  constructor({ context, modifiers, generatorKey, schema }: TsNumberArgs) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.modifiers = modifiers
  }

  override toString(): string {
    return applyModifiers(`number`, this.modifiers)
  }
}
