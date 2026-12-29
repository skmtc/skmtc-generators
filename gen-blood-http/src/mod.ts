import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { bloodJsonProjections } from '@skmtc/gen-blood-json'
import denoJson from '../deno.json' with { type: 'json' }
// The first file of the generator to load: `base.ts` and `ApiService.ts`
// import each other, and `ApiService.ts` must load first (see
// `ApiOperationBase` in `base.ts`).
import './ApiService.ts'
import { ApiOperation } from './ApiOperation.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'

// gen-blood-json's are here because the type of a parameter, of a body and
// of a response is rendered with `toBloodJsonType`.
export const bloodHttpProjections: readonly DeclaredProjection[] = [
  ApiOperation,
  ...bloodJsonProjections,
]

export const bloodHttpEntry = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: bloodHttpProjections,
  // Each operation gives a function of the service of its tag.
  transform({ context, operation, variant }) {
    context.insertOperation({ projection: ApiOperation, operation, variant })
  },
  // Blood allows one parameter between two slashes. It refuses the whole
  // service for a path such as `/{from}-{to}.json`, so leave that one out.
  isSupported({ operation }) {
    return !/\{[^/]*\{/.test(operation.path)
  },
})
