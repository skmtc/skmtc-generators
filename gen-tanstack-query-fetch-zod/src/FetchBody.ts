import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type FetchBodyArgs = {
  context: GenerateContextType
  /** The operation takes a JSON body, which the hook destructures as `body`. */
  hasBody: boolean
}

/** The `body` of a request, sent as JSON. A request with no body has none. */
export class FetchBody extends SnippetBase {
  hasBody: boolean

  constructor({ context, hasBody }: FetchBodyArgs) {
    super({ context })

    this.hasBody = hasBody
  }

  override toString(): string {
    return this.hasBody
      ? `
        body: JSON.stringify(body),`
      : ''
  }
}
