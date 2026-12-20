import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Group } from '@skmtc/core/Group'
import type { HeaderEntry } from './HeaderEntry.ts'
import type { JsonContentType } from './JsonContentType.ts'

type FetchHeadersArgs = {
  context: GenerateContextType
  /** `Content-Type` for a JSON body, then the header parameters. At least one is present. */
  entries: Group<JsonContentType | HeaderEntry>
}

/** The `headers` of a request. */
export class FetchHeaders extends SnippetBase {
  entries: Group<JsonContentType | HeaderEntry>

  constructor({ context, entries }: FetchHeadersArgs) {
    super({ context })

    this.entries = entries
  }

  override toString(): string {
    return `headers: ${this.entries},`
  }
}
