import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toModelEntry } from '@skmtc/core/toModelEntry'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { ErlangJsonProjection } from './ErlangJsonProjection.ts'

/** The projections of this generator, for the entry of a generator that inserts them. */
export const erlangJsonProjections: readonly DeclaredProjection[] = [
  ErlangJsonProjection,
]

export const erlangJsonEntry = toModelEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: erlangJsonProjections,
  // An array or a scalar that the parser made a model, as the root schema of
  // a body or a response, is written only when another definition refers to it.
  isSupported({ ref }) {
    return ref.origin !== 'root'
  },
  transform({ context, ref }) {
    context.insert({ projection: ErlangJsonProjection, ref })
  },
})
