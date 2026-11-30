import type { GenerateContextType, OasOperation } from '@skmtc/core'
import { toResponseSchemaName } from './base.ts'
import { EmptyCase } from './EmptyCase.ts'
import { isExactStatus } from './isExactStatus.ts'
import { JsonCase } from './JsonCase.ts'
import { RawCase } from './RawCase.ts'

type RouteResponsesArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: string
}

type ResponseCase = JsonCase | RawCase | EmptyCase

/**
 * What a route may answer with: one case for each status the operation
 * names, failures as well as successes.
 *
 * - A response with a JSON body is checked against its schema and served as
 *   JSON.
 * - A response with a body under another media type is served as the handler
 *   gives it.
 * - A response with no content is served with no body.
 *
 * Each response is in two places of the output, the route's `switch` and the
 * handler's result type, so this class reads the operation once and holds
 * both lists.
 */
export class RouteResponses {
  cases: ResponseCase[]
  members: ResponseCase['member'][]

  constructor({ context, operation, destinationPath }: RouteResponsesArgs) {
    this.cases = Object.entries(operation.responses)
      .filter(([status]) => isExactStatus(status))
      .map(([status, response]): ResponseCase => {
        const { content } = response.resolve()
        const schema = response.resolve().toSchema()

        if (schema !== undefined) {
          return new JsonCase({
            context,
            destinationPath,
            status,
            schema,
            fallbackName: toResponseSchemaName(operation, status),
          })
        }

        const [contentType] = Object.keys(content ?? {})

        return contentType === undefined
          ? new EmptyCase({ context, status })
          : new RawCase({ context, status, contentType })
      })

    this.members = this.cases.map(({ member }) => member)
  }
}
