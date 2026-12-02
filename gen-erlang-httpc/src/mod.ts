import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { erlangJsonProjections } from '@skmtc/gen-erlang-json'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { ServiceFunction } from './ServiceFunction.ts'

// gen-erlang-json's are here because each schema of an operation is
// inserted into it.
export const erlangHttpcProjections: readonly DeclaredProjection[] = [
  ServiceFunction,
  ...erlangJsonProjections,
]

export const erlangHttpcEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: erlangHttpcProjections,
  // Each operation gives a function of the module of its tag.
  transform({ context, operation, variant }) {
    context.insertOperation({ projection: ServiceFunction, operation, variant })
  },
  // A function is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
