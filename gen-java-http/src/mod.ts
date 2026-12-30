import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { jacksonProjections } from '@skmtc/gen-java-jackson'
import denoJson from '../deno.json' with { type: 'json' }
import { Api } from './Api.ts'
import { ServiceTag, toTag } from './base.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { Service } from './Service.ts'
import { ServiceMethod } from './ServiceMethod.ts'

// gen-java-jackson's are here because the type of a parameter, of a body
// and of a response is rendered with its `toJacksonValue`.
export const javaHttpProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  ...jacksonProjections,
]

export const javaHttpEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: javaHttpProjections,
  // Each operation gives a method of the service of its tag. `Api` is an
  // accumulator: it is found, or made for the first operation, and gets
  // the service of each operation, and its accessor the first time.
  transform({ context, operation, variant }) {
    const { serviceName, accessorName } = new ServiceTag(toTag(operation))
    const api = context.insert({ projection: Api })

    const service = api.toValue().insert({
      projection: Service,
      params: { serviceName },
    })

    api.toValue().addAccessor({ accessorName, serviceName: service.toName() })

    service.toValue().insert({ projection: ServiceMethod, operation, variant })
  },
  // A method is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
