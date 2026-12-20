import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import { List } from '@skmtc/lang-typescript'
import { QueryEntry } from './QueryEntry.ts'

type FetchQueryArgs = {
  context: GenerateContextType
  names: string[]
}

/**
 * The statements that build the query string of a request in `query`,
 * before the call. An operation with no query parameter has none, and its
 * URL has no query (`suffix`).
 */
export class FetchQuery extends SnippetBase {
  entries: List<QueryEntry[], '\n      ', 'none'>
  /** What follows the path in the URL. */
  suffix: string

  constructor({ context, names }: FetchQueryArgs) {
    super({ context })

    this.entries = new List(
      names.map(name => new QueryEntry({ context, name })),
      { separator: '\n      ', bookends: 'none' }
    )

    this.suffix = names.length === 0 ? '' : "${query === '' ? '' : `?${query}`}"
  }

  override toString(): string {
    return this.entries.values.length === 0
      ? ''
      : `const search = new URLSearchParams()
      ${this.entries}
      const query = search.toString()

      `
  }
}
