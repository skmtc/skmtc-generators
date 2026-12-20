import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { OasVoid } from '@skmtc/core/OasVoid'
import { toPathTemplate } from '@skmtc/lang-typescript'
import { FetchBody } from './FetchBody.ts'
import { FetchHeaders } from './FetchHeaders.ts'
import { FetchQuery } from './FetchQuery.ts'
import { ResponseParse } from './ResponseParse.ts'
import { ResponseVoid } from './ResponseVoid.ts'

type FetchRequestArgs = {
  context: GenerateContextType
  operation: OasOperation
  /** The zod schema of the success response. */
  responseName: string
}

/**
 * The body of a query or mutation function: the `fetch` call with the
 * operation's path, query and header parameters and its JSON body, the
 * status check, and the read of the response. It reads the parameters from
 * the variables that the hook destructures, and declares none of its own
 * beside them: the response is the argument of `then`, so a parameter may
 * have any name.
 */
export class FetchRequest extends SnippetBase {
  path: string
  method: string
  query: FetchQuery
  headers: FetchHeaders
  body: FetchBody
  response: ResponseParse | ResponseVoid

  constructor({ context, operation, responseName }: FetchRequestArgs) {
    super({ context })

    this.path = toPathTemplate(operation.path)
    this.method = operation.method.toUpperCase()

    const hasBody = operation.toRequestBody(({ schema }) => schema) !== undefined

    this.query = new FetchQuery({ context, names: operation.toParams(['query']).map(({ name }) => name) })

    this.headers = new FetchHeaders({
      context,
      names: operation.toParams(['header']).map(({ name }) => name),
      hasBody
    })

    this.body = new FetchBody({ context, hasBody })

    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

    this.response = responseSchema === undefined || responseSchema instanceof OasVoid
      ? new ResponseVoid({ context })
      : new ResponseParse({ context, schemaName: responseName })
  }

  override toString(): string {
    return `return fetch(\`${this.path}${this.query}\`, {
        method: '${this.method}',${this.headers}${this.body}
      }).then(async (res) => {
        if (!res.ok) {
          throw new Error(await res.text())
        }

        ${this.response}
      })`
  }
}
