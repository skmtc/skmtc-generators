// No own-path export in core: DeclaredProjection.
import type { DeclaredProjection } from '@skmtc/core'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { PhpDtoProjection } from '@skmtc/gen-php-dto'
import denoJson from '../deno.json' with { type: 'json' }
import { toClient } from './Client.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { ServiceMethod } from './ServiceMethod.ts'

// gen-php-dto's is here because the type of a parameter and of a response
// is rendered with its routers, which insert each model.
export const phpGuzzleProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  PhpDtoProjection,
]

export const phpGuzzleEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: phpGuzzleProjections,
  // Each operation gives a method of the service of its tag. The client
  // gets the service.
  transform({ context, operation, variant }) {
    context.insertOperation({ projection: ServiceMethod, operation, variant })

    toClient(context).add(operation)
  },
  // A method is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
