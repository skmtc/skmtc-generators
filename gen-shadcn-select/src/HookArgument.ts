import { List } from '@skmtc/core/List'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import { PathParamArgument } from './PathParamArgument.ts'

type HookArgumentArgs = {
  context: GenerateContextType
  /** The names of the path parameters, as the document has them. */
  names: string[]
}

/**
 * `{x: props.x}`: the argument of the query hook, with each path parameter.
 * `{}` for an operation with query parameters only.
 */
export class HookArgument extends SnippetBase {
  entries: List<PathParamArgument>

  constructor({ context, names }: HookArgumentArgs) {
    super({ context })

    this.entries = new List(names.map(name => new PathParamArgument({ context, name })))
  }

  override toString(): string {
    return `{${this.entries}}`
  }
}
