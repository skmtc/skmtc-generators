import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { ZodProjection } from '@skmtc/gen-zod'
import { isExactStatus } from './status.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RouteFallbackArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: WorkspacePath
}

/** The `default` response, with a JSON body. `named` are the statuses that have a response of their own. */
export type JsonFallbackResponse = { schemaName: string; named: string[] }

/** The `default` response, with no content. */
export type EmptyFallbackResponse = { named: string[] }

/**
 * What the document says an operation answers with for a status it does not
 * name: its `default` response. It is in `json` or in `empty`, or in none of
 * the two.
 *
 * A `default` with a body that is not JSON is not read, and a range (`4XX`)
 * is not either.
 *
 * The fallback is in two places of the output, after the route's `switch`
 * and in the handler's result type. This class is how both read the
 * operation. It renders nothing.
 */
export class RouteFallback {
  json: Maybe<JsonFallbackResponse>
  empty: Maybe<EmptyFallbackResponse>

  constructor({ context, operation, destinationPath }: RouteFallbackArgs) {
    const named = Object.keys(operation.responses).filter(isExactStatus)
    const fallback = Maybe.fromUndefined(operation.responses['default'])
      .map((response) => response.resolve())

    this.json = fallback
      .map((response) => response.toSchema())
      .map((ref) => ({
        named,
        schemaName: context.insert({ projection: ZodProjection, ref, destinationPath }).toName(),
      }))

    this.empty = fallback.map(({ content }) => isEmpty(content) ? { named } : nothing)
  }
}
