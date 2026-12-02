// No own-path export in core for DeclaredProjection.
import type { DeclaredProjection } from '@skmtc/core'
import { toModelEntry } from '@skmtc/core/toModelEntry'
import denoJson from '../deno.json' with { type: 'json' }
import { isSupported } from './base.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { RubyDataProjection } from './RubyDataProjection.ts'

/** The projections of this generator, for the entry of a generator that inserts them. */
export const rubyDataProjections: readonly DeclaredProjection[] = [
  RubyDataProjection,
]

export const rubyDataEntry = toModelEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: rubyDataProjections,
  // Ruby declares an object with properties and an enum. It has no name
  // for any other model, and a reference to one is written as its schema is.
  isSupported,
  transform({ context, ref }) {
    context.insertModel(RubyDataProjection, ref)
  },
})
