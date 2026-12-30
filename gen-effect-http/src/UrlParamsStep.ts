import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import { List } from '@skmtc/core/List'
import { QueryEntry } from './QueryEntry.ts'

type UrlParamsStepArgs = {
  context: GenerateContextType
  names: string[]
}

/** `HttpClientRequest.setUrlParams({ … })` — the query parameters, off `params`. */
export class UrlParamsStep extends SnippetBase {
  entries: List<QueryEntry>

  constructor({ context, names }: UrlParamsStepArgs) {
    super({ context })

    this.entries = new List(
      names.map((name) => new QueryEntry({ context, name })),
    )
  }

  override toString(): string {
    return `HttpClientRequest.setUrlParams({${this.entries}})`
  }
}
