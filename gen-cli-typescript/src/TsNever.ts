import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type ConstructorArgs = {
  context: GenerateContextType
  /** Optional attribution (gen-maps) input */
  generatorKey?: GeneratorKey
}

export class TsNever extends SnippetBase {
  type = 'never' as const

  constructor({ context, generatorKey }: ConstructorArgs) {
    super({ context, generatorKey })
  }

  override toString(): string {
    return 'never'
  }
}
