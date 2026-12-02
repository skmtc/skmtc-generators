import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toModelEntry } from '@skmtc/core/toModelEntry'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { PydanticProjection } from './PydanticProjection.ts'

/** The projections of this generator, for the entry of a generator that inserts them. */
export const pydanticProjections: readonly DeclaredProjection[] = [
  PydanticProjection,
]

export const pydanticEntry = toModelEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: pydanticProjections,
  transform({ context, ref }) {
    context.insertModel(PydanticProjection, ref)
  },
})
