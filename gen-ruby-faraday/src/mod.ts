import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { rubyDataProjections } from '@skmtc/gen-ruby-data'
import denoJson from '../deno.json' with { type: 'json' }
import { OperationService, toTag } from './base.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { Service } from './Service.ts'
import { ServiceMethod } from './ServiceMethod.ts'
import { Services } from './Services.ts'

// gen-ruby-data's are here because the value of a parameter, of a body
// and of a response is rendered with `toRubyDataValue`, which inserts
// each model that the value names.
export const rubyFaradayProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  ...rubyDataProjections,
]

export const rubyFaradayEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: rubyFaradayProjections,
  // Each operation gives a method of the service of its tag. The module
  // of the services is one Index for the whole run, and it holds the
  // service of each tag, with its accessor the first time.
  transform({ context, operation, variant }) {
    const { accessor, className } = new OperationService(toTag(operation))
    const services = context.insert({ projection: Services })

    const service = services.toValue().insert({
      projection: Service,
      params: { className },
    })

    services.toValue().addAccessor({ name: accessor, className: service.toName() })

    service.toValue().insert({ projection: ServiceMethod, operation, variant })
  },
  // A method is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
