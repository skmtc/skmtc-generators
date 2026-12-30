import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Group } from '@skmtc/core/Group'

type DestructuredParamsArgs = {
  context: GenerateContextType
  /** The parameters, in braces. */
  params: Group
  /** The property of Express's `Request` that holds them. */
  source: 'params' | 'query'
}

/** `const {cakeId} = req.params`: the parameters of one location, as variables. */
export class DestructuredParams extends SnippetBase {
  params: Group
  source: 'params' | 'query'

  constructor({ context, params, source }: DestructuredParamsArgs) {
    super({ context })

    this.params = params
    this.source = source
  }

  override toString(): string {
    return `const ${this.params} = req.${this.source}`
  }
}
