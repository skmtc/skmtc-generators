import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import { Group } from '@skmtc/core/Group'
import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { toPathTemplate } from '@skmtc/lang-typescript'
import { FetchBody } from './FetchBody.ts'
import { FetchHeaders } from './FetchHeaders.ts'
import { FetchQuery } from './FetchQuery.ts'
import { HeaderEntry } from './HeaderEntry.ts'
import { JsonContentType } from './JsonContentType.ts'
import { QueryEntry } from './QueryEntry.ts'
import type { ResponseParse } from './ResponseParse.ts'
import { ResponseVoid } from './ResponseVoid.ts'

type FetchRequestArgs = {
  context: GenerateContextType
  operation: OasOperation
  /** The read of the success response. `nothing` for an operation with no response schema. */
  read: Maybe<ResponseParse>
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
  query: Maybe<FetchQuery>
  headers: Maybe<FetchHeaders>
  body: Maybe<FetchBody>
  response: ResponseParse | ResponseVoid

  constructor({ context, operation, read }: FetchRequestArgs) {
    super({ context })

    this.path = toPathTemplate(operation.path)
    this.method = operation.method.toUpperCase()

    const requestBody = operation.toRequestBodySchema()

    this.query = Group.from(
      new List(operation.toParams(['query']).map(({ name }) => new QueryEntry({ context, name })), ',\n        '),
      '[\n        ',
      '\n      ]'
    ).map(params => new FetchQuery({ context, params }))

    this.headers = Group.from(
      new List<JsonContentType | HeaderEntry>([
        requestBody.map(() => new JsonContentType({ context })),
        ...operation.toParams(['header']).map(({ name }) => new HeaderEntry({ context, name }))
      ], ', '),
      '{ ',
      ' }'
    ).map(entries => new FetchHeaders({ context, entries }))

    this.body = requestBody.map(() => new FetchBody({ context }))

    this.response = read.valueOr(new ResponseVoid({ context }))
  }

  override toString(): string {
    return `return fetch(\`${this.path}${this.query}\`, {
        method: '${this.method}',
        ${this.headers}
        ${this.body}
      }).then(async (res) => {
        if (!res.ok) {
          throw new Error(await res.text())
        }

        ${this.response}
      })`
  }
}
