import { toModelEntry } from '@skmtc/core/toModelEntry'
import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { ArktypeProjection } from './ArktypeProjection.ts'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import denoJson from '../deno.json' with { type: 'json' }

/**
 * Every projection class gen-arktype can insert. A generator that inserts from
 * gen-arktype spreads this list into its entry's `projections`.
 */
export const arktypeProjections: readonly DeclaredProjection[] = [ArktypeProjection]

export const arktypeEntry = toModelEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: arktypeProjections,
  // Only `main`: a model has one type. Each reference to a model names
  // the type of `main`, and the one setting of a model is its name. The
  // run reports another variant as `notSupported`.
  isSupported({ variant }) {
    return variant === 'main'
  },
  transform({ context, ref }) {
    context.insert({ projection: ArktypeProjection, ref })
  }
})