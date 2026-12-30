import { List } from '@skmtc/core/List'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import { ParamArgument } from './ParamArgument.ts'

type HookArgumentArgs = {
  context: GenerateContextType
  /** The names of the required parameters, as the document has them. */
  names: string[]
}

/**
 * `{x: props.x}`: the argument of the query hook, with each required parameter.
 * `{}` for an operation with optional parameters only.
 */
export class HookArgument extends SnippetBase {
  entries: List<ParamArgument>

  constructor({ context, names }: HookArgumentArgs) {
    super({ context })

    this.entries = new List(names.map(name => new ParamArgument({ context, name })))
  }

  override toString(): string {
    return `{${this.entries}}`
  }
}
