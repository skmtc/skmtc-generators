import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { ZodProjection } from '@skmtc/gen-zod'
import { toResponseSchemaName } from './base.ts'
import { isExactStatus } from './status.ts'

type RouteFallbackArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: string
}

/** The `default` response, with a JSON body. `named` are the statuses that have a response of their own. */
export type JsonFallbackResponse = { schemaName: string; named: string[] }

/** The `default` response, with no content. */
export type EmptyFallbackResponse = { named: string[] }

/**
 * What the document says an operation answers with for a status it does not
 * name: its `default` response. There is at most one, so each list has one
 * item or none.
 *
 * A `default` with a body that is not JSON is not read, and a range (`4XX`)
 * is not either.
 *
 * The fallback is in two places of the output, after the route's `switch`
 * and in the handler's result type. This class reads the operation once for
 * both. It renders nothing.
 */
export class RouteFallback {
  json: JsonFallbackResponse[]
  empty: EmptyFallbackResponse[]

  constructor({ context, operation, destinationPath }: RouteFallbackArgs) {
    const named = Object.keys(operation.responses).filter(isExactStatus)
    // deno-lint-ignore skmtc/no-undefined-maybe -- the `default` key of the responses record, not a core Maybe field
    const fallback = operation.responses.default?.resolve()
    const schema = fallback?.toSchema()

    this.json = schema === undefined ? [] : [{
      named,
      schemaName: context.insertNormalizedModel(ZodProjection, {
        schema,
        fallbackName: toResponseSchemaName(operation, 'Default'),
        destinationPath,
      }).identifier.name,
    }]

    this.empty = fallback !== undefined && Object.keys(fallback.content ?? {}).length === 0
      ? [{ named }]
      : []
  }
}
