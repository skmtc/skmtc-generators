import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { ValidationTarget } from './RouteInputs.ts'

type ValidatedArgumentArgs = {
  context: GenerateContextType
  key: string
  target: ValidationTarget
}

/** `query: c.req.valid('query')`: one checked part of the request, passed to the handler. */
export class ValidatedArgument extends SnippetBase {
  key: string
  target: ValidationTarget

  constructor({ context, key, target }: ValidatedArgumentArgs) {
    super({ context })

    this.key = key
    this.target = target
  }

  override toString(): string {
    return `${this.key}: c.req.valid('${this.target}')`
  }
}
