// No own-path export in core: DeclaredProjection.
import type { DeclaredProjection } from '@skmtc/core'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { csStjProjections } from '@skmtc/gen-csharp-stj'
import denoJson from '../deno.json' with { type: 'json' }
import { toClientServices } from './ClientServices.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { ServiceMethod } from './ServiceMethod.ts'

// gen-csharp-stj's are here because the type of a parameter and of a
// response is rendered with `toCsStjType`.
export const csHttpProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  ...csStjProjections,
]

export const csHttpEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: csHttpProjections,
  // Each operation gives a method of the service of its tag. The client
  // gets the property of the service.
  transform({ context, operation, variant }) {
    context.insertOperation({ projection: ServiceMethod, operation, variant })

    toClientServices(context).add(operation)
  },
  // A method is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
