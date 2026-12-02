// No own-path export in @skmtc/core: DeclaredProjection.
import type { DeclaredProjection } from '@skmtc/core'
import { toModelEntry } from '@skmtc/core/toModelEntry'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { ScalaCirceProjection } from './ScalaCirceProjection.ts'

/** The projections of this generator, for the entry of a generator that inserts them. */
export const scalaCirceProjections: readonly DeclaredProjection[] = [
  ScalaCirceProjection,
]

export const scalaCirceEntry = toModelEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: scalaCirceProjections,
  transform({ context, ref }) {
    context.insertModel(ScalaCirceProjection, ref)
  },
})
