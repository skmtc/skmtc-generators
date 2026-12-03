import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toModelEntry } from '@skmtc/core/toModelEntry'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { ErlangJsonProjection } from './ErlangJsonProjection.ts'

/** The projections of this generator, for the entry of a generator that inserts them. */
export const erlangJsonProjections: readonly DeclaredProjection[] = [
  ErlangJsonProjection,
]

export const erlangJsonEntry = toModelEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: erlangJsonProjections,
  transform({ context, ref }) {
    context.insertModel(ErlangJsonProjection, ref)
  },
})
