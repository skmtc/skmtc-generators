import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type JsonFallbackArgs = {
  context: GenerateContextType
  /** The gen-zod schema of the body of the `default` response. */
  schemaName: string
}

/**
 * A `default` response with a JSON body. It comes after the `switch`: the
 * handler returned a status that has no case, and the route serves it with
 * that status, parsed with the schema of `default`.
 */
export class JsonFallback extends SnippetBase {
  schemaName: string

  constructor({ context, schemaName }: JsonFallbackArgs) {
    super({ context })

    this.schemaName = schemaName
  }

  override toString(): string {
    return `return c.json(${this.schemaName}.parse(result.body), result.status)`
  }
}
