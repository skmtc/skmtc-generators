import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type FetchBodyArgs = {
  context: GenerateContextType
}

/** The `body` of a request, sent as JSON. The hook destructures it as `body`. */
export class FetchBody extends SnippetBase {
  constructor({ context }: FetchBodyArgs) {
    super({ context })
  }

  override toString(): string {
    return 'body: JSON.stringify(body),'
  }
}
