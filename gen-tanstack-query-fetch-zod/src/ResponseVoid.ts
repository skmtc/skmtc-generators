import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type ResponseVoidArgs = {
  context: GenerateContextType
}

/**
 * The document gives the success response no body, so none is read: a
 * `204` has none, and `res.json()` would throw on it.
 */
export class ResponseVoid extends SnippetBase {
  constructor({ context }: ResponseVoidArgs) {
    super({ context })
  }

  override toString(): string {
    return 'return'
  }
}
