import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import { List } from '@skmtc/core/List'
import { HeaderEntry } from './HeaderEntry.ts'

type HeadersStepArgs = {
  context: GenerateContextType
  names: string[]
}

/** `HttpClientRequest.setHeaders({ … })` — the header parameters, off `params`. */
export class HeadersStep extends SnippetBase {
  entries: List<HeaderEntry>

  constructor({ context, names }: HeadersStepArgs) {
    super({ context })

    this.entries = new List(
      names.map((name) => new HeaderEntry({ context, name })),
    )
  }

  override toString(): string {
    return `HttpClientRequest.setHeaders({${this.entries}})`
  }
}
