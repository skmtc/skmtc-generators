import { toModelEntry } from '@skmtc/core/toModelEntry'
import { GENERATOR_ID, isSupported } from './base.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { PhpDtoProjection } from './PhpDtoProjection.ts'

export const phpDtoEntry = toModelEntry<EnrichmentSchema>({
  id: GENERATOR_ID,
  toEnrichmentSchema,
  projections: [PhpDtoProjection],
  // A model that PHP has no declaration for gets no file.
  isSupported,
  transform({ context, ref }) {
    context.insertModel(PhpDtoProjection, ref)
  },
})
