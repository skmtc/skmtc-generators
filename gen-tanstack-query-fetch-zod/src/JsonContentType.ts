import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type JsonContentTypeArgs = {
  context: GenerateContextType
}

/** The header that says the body is JSON. */
export class JsonContentType extends SnippetBase {
  constructor({ context }: JsonContentTypeArgs) {
    super({ context })
  }

  override toString(): string {
    return "'Content-Type': 'application/json'"
  }
}
