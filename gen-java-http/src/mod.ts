import type { DeclaredProjection } from '@skmtc/core'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { jacksonProjections } from '@skmtc/gen-java-jackson'
import denoJson from '../deno.json' with { type: 'json' }
import { toApi } from './Api.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { OperationSupport } from './OperationSupport.ts'
import { ServiceMethod } from './ServiceMethod.ts'

// gen-java-jackson's are here because the type of a parameter and of a
// response is rendered with `toJacksonType`.
export const javaHttpProjections: readonly DeclaredProjection[] = [
  ServiceMethod,
  ...jacksonProjections,
]

export const javaHttpEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: javaHttpProjections,
  // Each operation gives a method of the service of its tag. `Api` gets
  // the service.
  transform({ context, operation, variant }) {
    context.insertOperation({ projection: ServiceMethod, operation, variant })

    toApi(context).add(operation)
  },
  // A method is written only when it can do its job: `OperationSupport`
  // has each rule.
  isSupported({ operation }) {
    return new OperationSupport(operation).isSupported
  },
})
