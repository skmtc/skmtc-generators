// No own-path export in @skmtc/core: DeclaredProjection.
import type { DeclaredProjection } from '@skmtc/core'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { scalaCirceProjections } from '@skmtc/gen-scala-circe'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { ServiceMethod } from './ServiceMethod.ts'
import { toServices } from './Services.ts'

// gen-scala-circe's are here because the type of a parameter, of a body
// and of a response is rendered with `toScalaCirceType`.
export const scalaSttpProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  ...scalaCirceProjections,
]

export const scalaSttpEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: scalaSttpProjections,
  // Each operation gives a method of the service of its tag. The client
  // gets the service.
  transform({ context, operation, variant }) {
    context.insertOperation({ projection: ServiceMethod, operation, variant })

    toServices(context).add(operation)
  },
  // A method is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
