import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type ContentTypeInitArgs = {
  context: GenerateContextType
  contentType: string
}

/** The second argument of `HttpResponse.json`, which sets the `Content-Type` of the response. */
export class ContentTypeInit extends SnippetBase {
  contentType: string

  constructor({ context, contentType }: ContentTypeInitArgs) {
    super({ context })

    this.contentType = contentType
  }

  override toString(): string {
    return `, { headers: { 'Content-Type': ${JSON.stringify(this.contentType)} } }`
  }
}
