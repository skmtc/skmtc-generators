import type {
  OasOperationProjectionConstructorArgs,
  ToOasOperationIdentifierNameArgs,
} from '@skmtc/core/oasOperationTypes'
import { List } from '@skmtc/core/List'
import type { TsIdentifierType } from '@skmtc/lang-typescript'
import { HonoBase, type RouteOptions, toResultName } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { EmptyMember } from './EmptyMember.ts'
import { JsonMember } from './JsonMember.ts'
import { OtherStatus } from './OtherStatus.ts'
import { RawMember } from './RawMember.ts'
import { RouteFallback } from './RouteFallback.ts'
import { RouteResponses } from './RouteResponses.ts'

/**
 * `{ status: 200; body: … } | { status: 404; body: … }`: what a handler
 * returns, with one member for each status the operation names, and one for
 * its `default` response. A status the operation does not allow, or the body
 * of another status, does not compile.
 */
export class HandlerResult extends HonoBase {
  members: List<JsonMember | RawMember | EmptyMember>

  constructor(
    { context, operation, settings, options }: OasOperationProjectionConstructorArgs<
      EnrichmentSchema,
      RouteOptions
    >,
  ) {
    super({ context, operation, settings, options })

    const destinationPath = settings.exportPath
    const responses = new RouteResponses({ context, operation, destinationPath })
    const fallback = new RouteFallback({ context, operation, destinationPath })

    this.members = new List(
      [
        ...responses.json.map(({ status, schemaName }) =>
          new JsonMember({ context, destinationPath, status, schemaName })
        ),
        ...responses.raw.map(({ status }) => new RawMember({ context, status })),
        ...responses.empty.map(({ status }) => new EmptyMember({ context, status })),
        fallback.json.map(({ schemaName, named }) =>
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
        fallback.empty.map(({ named }) =>
          new EmptyMember({
            context,
            status: new OtherStatus({ context, destinationPath, statusType: 'StatusCode', named }),
          })
        ),
      ],
      ' | ',
    )
  }

  static override toIdentifierName(
    { operation, options }: ToOasOperationIdentifierNameArgs<EnrichmentSchema, RouteOptions>,
  ): string {
    return toResultName({ operation, options })
  }

  static override toIdentifierType(): TsIdentifierType {
    return { type: 'type' }
  }

  override toString(): string {
    return `${this.members}`
  }
}
