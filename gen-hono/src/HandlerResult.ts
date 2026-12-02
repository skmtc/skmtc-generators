import type { GenerateContextType } from '@skmtc/core/generate'
import { List, TsSnippet } from '@skmtc/lang-typescript'
import { EmptyMember } from './EmptyMember.ts'
import { JsonMember } from './JsonMember.ts'
import { OtherStatus } from './OtherStatus.ts'
import { RawMember } from './RawMember.ts'
import type { RouteFallback } from './RouteFallback.ts'
import type { RouteResponses } from './RouteResponses.ts'

type HandlerResultArgs = {
  context: GenerateContextType
  destinationPath: string
  responses: RouteResponses
  fallback: RouteFallback
}

/**
 * `{ status: 200; body: … } | { status: 404; body: … }`: what a handler
 * returns, with one member for each status the operation names, and one for
 * its `default` response. A status the operation does not allow, or the body
 * of another status, does not compile.
 */
export class HandlerResult extends TsSnippet {
  members: List<(JsonMember | RawMember | EmptyMember)[], ' | '>

  constructor({ context, destinationPath, responses, fallback }: HandlerResultArgs) {
    super({ context })

    this.members = new List(
      [
        ...responses.json.map(({ status, schemaName }) =>
          new JsonMember({ context, destinationPath, status, schemaName })
        ),
        ...responses.raw.map(({ status }) => new RawMember({ context, status })),
        ...responses.empty.map(({ status }) => new EmptyMember({ context, status })),
        ...fallback.json.map(({ schemaName, named }) =>
          new JsonMember({
            context,
            destinationPath,
            schemaName,
            status: new OtherStatus({
              context,
              destinationPath,
              statusType: 'ContentfulStatusCode',
              named,
            }),
          })
        ),
        ...fallback.empty.map(({ named }) =>
          new EmptyMember({
            context,
            status: new OtherStatus({ context, destinationPath, statusType: 'StatusCode', named }),
          })
        ),
      ],
      { separator: ' | ' },
    )
  }

  override toString(): string {
    return `${this.members}`
  }
}
