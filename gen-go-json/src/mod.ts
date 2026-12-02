import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toModelEntry } from '@skmtc/core/toModelEntry'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { GoJsonProjection } from './GoJsonProjection.ts'

/** The projections of this generator, for the entry of a generator that inserts them. */
export const goJsonProjections: readonly DeclaredProjection[] = [
  GoJsonProjection,
]

export const goJsonEntry = toModelEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: goJsonProjections,
  transform({ context, ref }) {
    context.insertModel(GoJsonProjection, ref)
  },
})
