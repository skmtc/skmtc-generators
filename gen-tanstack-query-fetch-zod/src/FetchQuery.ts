import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import { List } from '@skmtc/lang-typescript'
import { QueryEntry } from './QueryEntry.ts'

type FetchQueryArgs = {
  context: GenerateContextType
  names: string[]
}

/**
 * The query of a request's URL, after its path. It declares no variable: the
 * hook's parameters are variables in the same function, and a parameter
 * named like one (`query`, `search`) would be read before it is declared. An
 * operation with no query parameter has no query. One whose parameters are
 * all left out ends its URL with `?`.
 */
export class FetchQuery extends SnippetBase {
  entries: List<QueryEntry[], ',\n        ', 'none'>

  constructor({ context, names }: FetchQueryArgs) {
    super({ context })

    this.entries = new List(
      names.map(name => new QueryEntry({ context, name })),
      { separator: ',\n        ', bookends: 'none' }
    )
  }

  override toString(): string {
    return this.entries.values.length === 0
      ? ''
      : `?\${new URLSearchParams([
        ${this.entries}
      ])}`
  }
}
