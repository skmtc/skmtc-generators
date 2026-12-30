import { toModelEntry } from '@skmtc/core/toModelEntry'
import { GENERATOR_ID, toPhpDtoRefDeclaration } from './base.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'
import { PhpDtoProjection } from './PhpDtoProjection.ts'

export const phpDtoEntry = toModelEntry<EnrichmentSchema>({
  id: GENERATOR_ID,
  toEnrichmentSchema,
  projections: [PhpDtoProjection],
  // A model that PHP has no declaration for gets no file.
  isSupported({ ref, context }) {
    return toPhpDtoRefDeclaration({ context, ref }).identifierType !==
      undefined
  },
  transform({ context, ref }) {
    context.insert({ projection: PhpDtoProjection, ref })
  },
})
