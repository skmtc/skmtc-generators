import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { pydanticProjections } from '@skmtc/gen-pydantic'
import denoJson from '../deno.json' with { type: 'json' }
import { ASYNC, SYNC, toTag } from './base.ts'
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
  // resource. The two clients get the same operations in the same order, so
  // they give a resource the same params.
  transform({ context, operation, variant }) {
    const tag = toTag(operation)
    const client = context.insert({ projection: ClientClass, params: { flavor: SYNC } }).toValue()
    const asyncClient = context.insert({ projection: ClientClass, params: { flavor: ASYNC } }).toValue()

    client
      .insert({ projection: Resource, params: client.claimResource(tag) })
      .toValue()
      .insert({ projection: ResourceMethod, operation, variant })

    asyncClient
      .insert({ projection: AsyncResource, params: asyncClient.claimResource(tag) })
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
