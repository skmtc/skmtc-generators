import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import { SnippetBase } from '@skmtc/core/SnippetBase'

type ConstructorArgs = {
  context: GenerateContextType
  /** Optional attribution (gen-maps) input */
  generatorKey?: GeneratorKey
}

export class TsNull extends SnippetBase {
  type = 'null' as const

  constructor({ context, generatorKey }: ConstructorArgs) {
    super({ context, generatorKey })
  }

  override toString(): string {
    return 'null'
  }
}
