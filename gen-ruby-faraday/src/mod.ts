// No own-path export in core for DeclaredProjection.
import type { DeclaredProjection } from '@skmtc/core'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { rubyDataProjections } from '@skmtc/gen-ruby-data'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { ServiceMethod } from './ServiceMethod.ts'
import { toServices } from './Services.ts'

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
  // Each operation gives a method of the service of its tag. The client
  // gets the service, with the file that the engine gave it.
  transform({ context, operation, variant }) {
    const method = context.insertOperation({
      projection: ServiceMethod,
      operation,
      variant,
    })

    toServices(context).add({ operation, path: method.toExportPath() })
  },
  // A method is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
