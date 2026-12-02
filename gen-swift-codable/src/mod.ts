// No own-path export in core for DeclaredProjection.
import type { DeclaredProjection } from '@skmtc/core'
import { toModelEntry } from '@skmtc/core/toModelEntry'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { SwiftCodableProjection } from './SwiftCodableProjection.ts'

/** The projections of this generator, for the entry of a generator that inserts them. */
export const swiftCodableProjections: readonly DeclaredProjection[] = [
  SwiftCodableProjection,
]

export const swiftCodableEntry = toModelEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: swiftCodableProjections,
  transform({ context, ref }) {
    context.insertModel(SwiftCodableProjection, ref)
  },
})
