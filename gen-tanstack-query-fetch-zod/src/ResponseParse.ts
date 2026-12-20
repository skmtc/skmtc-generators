import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type ResponseParseArgs = {
  context: GenerateContextType
  /** The zod schema of the success response. */
  schemaName: string
}

/** Reads the JSON body of a success and parses it with its zod schema. */
export class ResponseParse extends SnippetBase {
  schemaName: string

  constructor({ context, schemaName }: ResponseParseArgs) {
    super({ context })

    this.schemaName = schemaName
  }

  override toString(): string {
    return `return ${this.schemaName}.parse(await res.json())`
  }
}
