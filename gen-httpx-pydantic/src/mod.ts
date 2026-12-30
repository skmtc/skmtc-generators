import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { pydanticProjections } from '@skmtc/gen-pydantic'
import denoJson from '../deno.json' with { type: 'json' }
import { ASYNC, SYNC, toResourceParams } from './base.ts'
import { ClientClass } from './Client.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { AsyncResource, Resource } from './Resource.ts'
import { AsyncResourceMethod, ResourceMethod } from './ResourceMethod.ts'
import { SuccessResponses } from './SuccessResponses.ts'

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
    const params = toResourceParams({ context, operation })

    context
      .insert({ projection: ClientClass, params: { flavor: SYNC } })
      .toValue()
      .insert({ projection: Resource, params })
      .toValue()
      .insert({ projection: ResourceMethod, operation, variant })

    context
      .insert({ projection: ClientClass, params: { flavor: ASYNC } })
      .toValue()
      .insert({ projection: AsyncResource, params })
      .toValue()
      .insert({ projection: AsyncResourceMethod, operation, variant })
  },
  // A method is written only when it can do its job: a body and each
  // success response that are JSON, or absent. A multipart upload or a
  // binary download gets no method, not a method that sends or returns
  // nothing.
  isSupported({ operation }) {
    const hasJsonBody = operation.requestBody
      .map((body) => !body.resolve().toSchema().isNothing())
      .valueOr(true)

    return ['get', 'post', 'put', 'patch', 'delete'].includes(operation.method) &&
      hasJsonBody &&
      new SuccessResponses(operation).isJson
  },
})
