// No own-path export in core for DeclaredProjection.
import type { DeclaredProjection } from '@skmtc/core'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { swiftCodableProjections } from '@skmtc/gen-swift-codable'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { ServiceMethod } from './ServiceMethod.ts'

// gen-swift-codable's are here because the type of a parameter, of a
// body and of a response is rendered with `toSwiftCodableType`.
export const swiftUrlSessionProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  ...swiftCodableProjections,
]

export const swiftUrlSessionEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: swiftUrlSessionProjections,
  // Each operation gives a method of the service of its tag.
  transform({ context, operation, variant }) {
    context.insertOperation({ projection: ServiceMethod, operation, variant })
  },
  // A method is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
