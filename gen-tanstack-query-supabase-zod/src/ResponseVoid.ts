import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type ResponseVoidArgs = {
  context: GenerateContextType
}

/** The end of a call whose success response has no schema: it gives nothing. */
export class ResponseVoid extends SnippetBase {
  constructor({ context }: ResponseVoidArgs) {
    super({ context })
  }

  override toString(): string {
    return 'return'
  }
}
