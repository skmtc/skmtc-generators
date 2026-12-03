import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toModelEntry } from '@skmtc/core/toModelEntry'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { RsSerdeProjection } from './RsSerdeProjection.ts'

/** The projections of this generator, for the entry of a generator that inserts them. */
export const rsSerdeProjections: readonly DeclaredProjection[] = [
  RsSerdeProjection,
]

export const rsSerdeEntry = toModelEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: rsSerdeProjections,
  transform({ context, ref }) {
    context.insertModel(RsSerdeProjection, ref)
  },
})
