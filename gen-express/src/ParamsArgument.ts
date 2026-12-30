import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Group } from '@skmtc/core/Group'
import type { ParamEntry } from './ParamEntry.ts'

type ParamsArgumentArgs = {
  context: GenerateContextType
  /** The path and query parameters, in braces. */
  params: Group<ParamEntry>
}

/** `params: {cakeId, limit}`: the parameters of the request, passed to the service. */
export class ParamsArgument extends SnippetBase {
  params: Group<ParamEntry>

  constructor({ context, params }: ParamsArgumentArgs) {
    super({ context })

    this.params = params
  }

  override toString(): string {
    return `params: ${this.params}`
  }
}
