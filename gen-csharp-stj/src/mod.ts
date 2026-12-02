// No own-path export in core: DeclaredProjection.
import type { DeclaredProjection } from '@skmtc/core'
import { toModelEntry } from '@skmtc/core/toModelEntry'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { CsStjProjection } from './CsStjProjection.ts'

/** The projections of this generator, for the entry of a generator that inserts them. */
export const csStjProjections: readonly DeclaredProjection[] = [
  CsStjProjection,
]

export const csStjEntry = toModelEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: csStjProjections,
  transform({ context, ref }) {
    context.insertModel(CsStjProjection, ref)
  },
})
