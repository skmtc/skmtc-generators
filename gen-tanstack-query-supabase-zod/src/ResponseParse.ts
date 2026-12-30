import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type ResponseParseArgs = {
  context: GenerateContextType
  /** The name of the zod schema of the success response. */
  schemaName: string
}

/** The read of the success response: the data of the call, parsed with the zod schema of the response. */
export class ResponseParse extends SnippetBase {
  schemaName: string

  constructor({ context, schemaName }: ResponseParseArgs) {
    super({ context })

    this.schemaName = schemaName
  }

  override toString(): string {
    return `return ${this.schemaName}.parse(data)`
  }
}
