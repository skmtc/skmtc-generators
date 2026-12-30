import { toModelEntry } from '@skmtc/core/toModelEntry'
import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import denoJson from '../deno.json' with { type: 'json' }
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { KotlinProjection } from './KotlinProjection.ts'

/**
 * Every projection class gen-kotlin-jackson can insert. A generator that
 * inserts from gen-kotlin-jackson, or renders with `toKotlinValue`, spreads
 * this list into its entry's `projections`.
 */
export const kotlinJacksonProjections: readonly DeclaredProjection[] = [KotlinProjection]

export const kotlinJacksonEntry = toModelEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: kotlinJacksonProjections,
  // An array or a scalar that the parser made a model, as the root schema of
  // a body or a response, is written only when another definition refers to it.
  isSupported({ ref }) {
    return ref.origin !== 'root'
  },
  transform({ context, ref }) {
    context.insert({ projection: KotlinProjection, ref })
  },
})
