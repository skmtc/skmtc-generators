import { type DeclaredProjection, toOasOperationEntry } from '@skmtc/core'
import { pydanticProjections } from '@skmtc/gen-pydantic'
import denoJson from '../deno.json' with { type: 'json' }
import { ASYNC, SYNC } from './base.ts'
import { toClientClass } from './Client.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { AsyncResourceMethod, ResourceMethod } from './ResourceMethod.ts'

// gen-pydantic's are here because a parameter's type is rendered with
// `toPydanticType`.
export const httpxPydanticProjections: readonly DeclaredProjection[] = [
  ResourceMethod,
  AsyncResourceMethod,
  ...pydanticProjections,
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
  isSupported({ operation }) {
    return ['get', 'post', 'put', 'patch', 'delete'].includes(operation.method)
  },
})
