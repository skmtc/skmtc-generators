import { TsSnippet } from '@skmtc/lang-typescript'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ValibotVoidArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

export class ValibotVoid extends TsSnippet {
  type = 'void' as const

  constructor({ context, generatorKey, destinationPath }: ValibotVoidArgs) {
    super({ context, generatorKey })

    this.register({ imports: { valibot: [{ '*': 'v' }] }, destinationPath })
  }

  override toString(): string {
    return 'v.undefined()'
  }
}
