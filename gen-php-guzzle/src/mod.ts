import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { PhpDtoProjection } from '@skmtc/gen-php-dto'
import { GENERATOR_ID, toServiceParams } from './base.ts'
import { Client } from './Client.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { Service } from './Service.ts'
import { ServiceMethod } from './ServiceMethod.ts'

// gen-php-dto's is here because the type of a parameter and of a response
// is rendered with its router, which inserts each model.
export const phpGuzzleProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  PhpDtoProjection,
]

export const phpGuzzleEntry = toOasOperationEntry<EnrichmentSchema>({
  id: GENERATOR_ID,
  toEnrichmentSchema,
  projections: phpGuzzleProjections,
  // Each operation gives a method of the service of its tag. The client
  // gets the service.
  transform({ context, operation, variant }) {
    const client = context.insert({ projection: Client })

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
