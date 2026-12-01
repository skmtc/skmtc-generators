import { type DeclaredProjection, toModelEntry } from '@skmtc/core'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { TypedDictProjection } from './TypedDictProjection.ts'

/** The projections of this generator, for the entry of a generator that inserts them. */
export const typedDictProjections: readonly DeclaredProjection[] = [
  TypedDictProjection,
]

export const typedDictEntry = toModelEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: typedDictProjections,
  transform({ context, ref }) {
    context.insertModel(TypedDictProjection, ref)
  },
})
