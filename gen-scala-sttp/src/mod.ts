import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { scalaCirceProjections } from '@skmtc/gen-scala-circe/entry'
import denoJson from '../deno.json' with { type: 'json' }
import { toServiceParams } from './base.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { Service } from './Service.ts'
import { ServiceMethod } from './ServiceMethod.ts'
import { Services } from './Services.ts'

// gen-scala-circe's are here because the type of a parameter, of a body
// and of a response is rendered with `toScalaCirceValue`.
export const scalaSttpProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  ...scalaCirceProjections,
]

export const scalaSttpEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: scalaSttpProjections,
  // Each operation gives a method of the service of its tag. The service
  // adds itself to the client when it is made: see `Service`.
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
