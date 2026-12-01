import {
  type DeclaredProjection,
  isEmpty,
  toOasOperationEntry,
} from '@skmtc/core'
import { pydanticProjections } from '@skmtc/gen-pydantic'
import { typedDictProjections } from '@skmtc/gen-typeddict'
import denoJson from '../deno.json' with { type: 'json' }
import { ASYNC, SYNC } from './base.ts'
import { toClientClass } from './Client.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { AsyncResourceMethod, ResourceMethod } from './ResourceMethod.ts'

// gen-pydantic's and gen-typeddict's are here because a parameter's type
// is rendered with `toPydanticType` and `toTypedDictType`.
export const httpxPydanticProjections: readonly DeclaredProjection[] = [
  ResourceMethod,
  AsyncResourceMethod,
  ...pydanticProjections,
  ...typedDictProjections,
]

export const httpxPydanticEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: httpxPydanticProjections,
  // Each operation gives a method in the blocking class of its resource
  // and one in the async class. Each client gets the accessor of the
  // resource.
  transform({ context, operation, variant }) {
    context.insertOperation({ projection: ResourceMethod, operation, variant })
    context.insertOperation({
      projection: AsyncResourceMethod,
      operation,
      variant,
    })

    toClientClass(context, SYNC).add(operation)
    toClientClass(context, ASYNC).add(operation)
  },
  // A method is written only when it can do its job: a body and a
  // response that are JSON, or absent. A multipart upload or a binary
  // download gets no method, not a method that sends or returns nothing.
  isSupported({ operation }) {
    const body = operation.requestBody?.resolve()
    const response = operation.toSuccessResponse()?.resolve()

    return ['get', 'post', 'put', 'patch', 'delete'].includes(operation.method) &&
      (body === undefined || body.toSchema() !== undefined) &&
      (isEmpty(response?.content ?? {}) || response?.toSchema() !== undefined)
  },
})
