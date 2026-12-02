import { type EmptyEnrichments, emptyEnrichmentSchema } from '@skmtc/core/Enrichments'

// No configuration: the output folder is fixed in base.ts, and a project
// scopes the operations it serves with `skmtc.config.json#settings.include`.
export const toEnrichmentSchema = () => emptyEnrichmentSchema

export type EnrichmentSchema = EmptyEnrichments
