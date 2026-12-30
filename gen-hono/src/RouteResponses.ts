import type { GenerateContextType } from '@skmtc/core/generate'
import { Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasResponse } from '@skmtc/core/OasResponse'
import { ZodProjection } from '@skmtc/gen-zod'
import { isContentlessStatus, isExactStatus } from './status.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RouteResponsesArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: WorkspacePath
}

/** A response with a JSON body, and the gen-zod schema of that body. */
export type JsonResponse = { status: string; schemaName: string }

/** A response with a body that is not JSON, and the media type of that body. */
export type RawResponse = { status: string; contentType: string }

/** A response with no body. */
export type EmptyResponse = { status: string }

/**
 * What the document says an operation answers with: each status it names,
 * failures as well as successes, by the kind of its body.
 *
 * A status that carries no body (`204`, `304`) is an empty response, also
 * when the document gives it content: HTTP has no body for it.
 *
 * The `default` response is read by `RouteFallback`.
 *
 * Each response is in two places of the output, the route's `switch` and the
 * handler's result type. This class is how both read the operation. It
 * renders nothing.
 */
export class RouteResponses {
  json: JsonResponse[]
  raw: RawResponse[]
  empty: EmptyResponse[]

  constructor({ context, operation, destinationPath }: RouteResponsesArgs) {
    const responses = Object.entries(operation.responses)
      .filter(([status]) => isExactStatus(status))
      .map(([status, response]) => {
        const body: Maybe<OasResponse> = isContentlessStatus(status)
          ? nothing
          : new Present(response.resolve())

        return {
          status,
          schema: body.map((resolved) => resolved.toSchema()),
          contentType: body.map(({ content }) => Maybe.fromUndefined(Object.keys(content).at(0))),
        }
      })

    this.json = responses.flatMap(({ status, schema }) =>
      schema
        .map((ref) => [{
          status,
          schemaName: context.insert({ projection: ZodProjection, ref, destinationPath }).toName(),
        }])
        .valueOr([])
    )

    this.raw = responses.flatMap(({ status, schema, contentType }) =>
      schema.isNothing()
        ? contentType.map((mediaType) => [{ status, contentType: mediaType }]).valueOr([])
        : []
    )

    this.empty = responses.flatMap(({ status, contentType }) =>
      contentType.isNothing() ? [{ status }] : []
    )
  }
}
