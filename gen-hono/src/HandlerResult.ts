import type { GenerateContextType } from '@skmtc/core'
import { List, TsSnippet } from '@skmtc/lang-typescript'
import { EmptyMember } from './EmptyMember.ts'
import { JsonMember } from './JsonMember.ts'
import { RawMember } from './RawMember.ts'
import type { RouteResponses } from './RouteResponses.ts'

type HandlerResultArgs = {
  context: GenerateContextType
  destinationPath: string
  responses: RouteResponses
}

/**
 * `{ status: 200; body: … } | { status: 404; body: … }`: what a handler
 * returns, with one member for each status the operation names. A status the
 * operation does not name, or the body of another status, does not compile.
 */
export class HandlerResult extends TsSnippet {
  members: List<(JsonMember | RawMember | EmptyMember)[], ' | '>

  constructor({ context, destinationPath, responses }: HandlerResultArgs) {
    super({ context })

    this.members = new List(
      [
        ...responses.json.map(({ status, schemaName }) =>
          new JsonMember({ context, destinationPath, status, schemaName })
        ),
        ...responses.raw.map(({ status }) => new RawMember({ context, status })),
        ...responses.empty.map(({ status }) => new EmptyMember({ context, status })),
      ],
      { separator: ' | ' },
    )
  }

  override toString(): string {
    return `${this.members}`
  }
}
