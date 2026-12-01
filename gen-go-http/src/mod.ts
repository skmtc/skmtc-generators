import {
  type DeclaredProjection,
  isEmpty,
  toOasOperationEntry,
} from '@skmtc/core'
import { goJsonProjections } from '@skmtc/gen-go-json'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { ServiceMethod } from './ServiceMethod.ts'
import { toServices } from './Services.ts'

// gen-go-json's are here because the type of a parameter and of a
// response is rendered with `toGoJsonType`.
export const goHttpProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  ...goJsonProjections,
]

export const goHttpEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: goHttpProjections,
  // Each operation gives a method of the service of its tag. The client
  // gets the service.
  transform({ context, operation, variant }) {
    context.insertOperation({ projection: ServiceMethod, operation, variant })

    toServices(context).add(operation)
  },
  // A method is written only when it can do its job: a body and a
  // response that are JSON, or absent. A multipart upload or a binary
  // download gets no method, not a method that sends or returns nothing.
  //
  // A query parameter that is an object has no method either: its form in
  // the query depends on a `style` that the client does not write.
  isSupported({ operation }) {
    const body = operation.requestBody?.resolve()
    const response = operation.toSuccessResponse()?.resolve()

    const hasObjectQuery = operation.toParams(['query']).some((parameter) =>
      'properties' in parameter.toSchema().resolve()
    )

    return ['get', 'post', 'put', 'patch', 'delete'].includes(operation.method) &&
      (body === undefined || body.toSchema() !== undefined) &&
      (isEmpty(response?.content ?? {}) || response?.toSchema() !== undefined) &&
      !hasObjectQuery
  },
})
