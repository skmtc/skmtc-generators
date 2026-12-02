import {
  type EmptyEnrichments,
  emptyEnrichmentSchema,
} from '@skmtc/core/Enrichments'

// The opt-out. To accept options for each operation, replace it with a
// valibot schema of three scopes ({ subject, generator, stack }): see
// "Enrichments and options" in references/engine.md of the
// skmtc-generator skill. It must stay a function that returns the schema.
export const toEnrichmentSchema = () => emptyEnrichmentSchema

export type EnrichmentSchema = EmptyEnrichments
