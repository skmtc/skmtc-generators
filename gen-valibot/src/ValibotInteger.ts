import { TsSnippet } from '@skmtc/lang-typescript'
import { applyModifiers } from './applyModifiers.ts'
import { toNumberEnum } from './numberEnum.ts'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { Maybe } from '@skmtc/core/Nothing'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ValibotIntegerArgs = {
  context: GenerateContextType
  integerSchema: OasInteger
  modifiers: Modifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

export class ValibotInteger extends TsSnippet {
  type = 'integer' as const
  modifiers: Modifiers
  enums: Maybe<number[] | (number | null)[]>

  constructor({ context, generatorKey, destinationPath, modifiers, integerSchema }: ValibotIntegerArgs) {
    super({ context, generatorKey, stackTrail: integerSchema.stackTrail.clone() })

    this.modifiers = modifiers
    this.enums = integerSchema.enums

    this.register({ imports: { valibot: [{ '*': 'v' }] }, destinationPath })
  }

  override toString(): string {
    const content = this.enums.map(toNumberEnum).valueOr('v.pipe(v.number(), v.integer())')

    return applyModifiers(content, this.modifiers)
  }
}
