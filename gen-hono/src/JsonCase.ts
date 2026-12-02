import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type JsonCaseArgs = {
  context: GenerateContextType
  status: string
  /** The gen-zod schema of the body of this status. */
  schemaName: string
}

/**
 * A response with a JSON body. What is served is the handler's body parsed
 * with the schema of that status, so a key the document does not declare
 * does not leave the server, and a body the document does not allow throws
 * a `ZodError` that reaches `app.onError`.
 */
export class JsonCase extends SnippetBase {
  status: string
  schemaName: string

  constructor({ context, status, schemaName }: JsonCaseArgs) {
    super({ context })

    this.status = status
    this.schemaName = schemaName
  }

  override toString(): string {
    return `case ${this.status}:
        return c.json(${this.schemaName}.parse(result.body), ${this.status})`
  }
}
