import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toModelEntry } from '@skmtc/core/toModelEntry'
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
  isSupported({ ref }) {
    return ref.origin !== 'root'
  },
  transform({ context, ref }) {
    context.insert({ projection: TypedDictProjection, ref })
  },
})
