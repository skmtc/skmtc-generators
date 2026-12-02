// Core has no path of its own for `DeclaredProjection`.
import type { DeclaredProjection } from '@skmtc/core'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { rsSerdeProjections } from '@skmtc/gen-rust-serde'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { ServiceMethod } from './ServiceMethod.ts'

// gen-rust-serde's are here because the type of a parameter, of a body
// and of a response is rendered with `toRsSerdeType`.
export const rsReqwestProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  ...rsSerdeProjections,
]

export const rsReqwestEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: rsReqwestProjections,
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
