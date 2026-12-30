import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Group } from '@skmtc/core/Group'
import type { ParamEntry } from './ParamEntry.ts'

type DestructuredParamsArgs = {
  context: GenerateContextType
  /** The parameters, in braces. */
  params: Group<ParamEntry>
  /** The method of Hono's request that gives them. */
  source: 'param' | 'query'
}

/** `const {cakeId} = c.req.param()`: the parameters of one location, as variables. */
export class DestructuredParams extends SnippetBase {
  params: Group<ParamEntry>
  source: 'param' | 'query'

  constructor({ context, params, source }: DestructuredParamsArgs) {
    super({ context })

    this.params = params
    this.source = source
  }

  override toString(): string {
    return `const ${this.params} = c.req.${this.source}()`
  }
}
