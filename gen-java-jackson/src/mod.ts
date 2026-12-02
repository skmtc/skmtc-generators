import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toModelEntry } from '@skmtc/core/toModelEntry'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { JacksonProjection } from './JacksonProjection.ts'

/** The projections of this generator, for the entry of a generator that inserts them. */
export const jacksonProjections: readonly DeclaredProjection[] = [
  JacksonProjection,
]

export const jacksonEntry = toModelEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: jacksonProjections,
  transform({ context, ref }) {
    context.insertModel(JacksonProjection, ref)
  },
})
