import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { goJsonProjections } from '@skmtc/gen-go-json'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { ServiceMethod } from './ServiceMethod.ts'
import { toServiceParams } from './base.ts'
import { Service } from './Service.ts'
import { Services } from './Services.ts'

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
    const services = context.insert({ projection: Services })

    const service = services.toValue().insert({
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
