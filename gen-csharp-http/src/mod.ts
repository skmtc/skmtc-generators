import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { CsStjProjection } from '@skmtc/gen-csharp-stj/CsStjProjection'
import denoJson from '../deno.json' with { type: 'json' }
import { toServiceParams } from './base.ts'
import { ClientServices } from './ClientServices.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { Service } from './Service.ts'
import { ServiceMethod } from './ServiceMethod.ts'

// The projection of gen-csharp-stj is here because the type of a
// parameter and of a response is rendered with `toCsStjType`.
export const csHttpProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  CsStjProjection,
]

export const csHttpEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: csHttpProjections,
  // Each operation gives a method of the service of its tag. The first
  // method of a service makes its class, and the class adds its property
  // to the client.
  transform({ context, operation, variant }) {
    const client = context.insert({ projection: ClientServices })

    const service = client.toValue().insert({
      projection: Service,
      params: toServiceParams(operation),
    })

    service.toValue().insert({ projection: ServiceMethod, operation, variant })
  },
  // A method is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
