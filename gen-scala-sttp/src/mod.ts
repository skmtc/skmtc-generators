import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { scalaCirceProjections } from '@skmtc/gen-scala-circe/entry'
import denoJson from '../deno.json' with { type: 'json' }
import { toAccessorName, toServiceName, toTag } from './base.ts'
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
  // Each operation gives a method of the service of its tag. The trait of
  // the services gets the accessor of each service the first time.
  transform({ context, operation, variant }) {
    const tag = toTag(operation)
    const services = context.insert({ projection: Services })

    const service = services.toValue().insert({
      projection: Service,
      params: { serviceName: toServiceName(tag) },
    })

    services.toValue().addAccessor({ name: toAccessorName(tag), serviceName: service.toName() })

    service.toValue().insert({ projection: ServiceMethod, operation, variant })
  },
  // A method is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
