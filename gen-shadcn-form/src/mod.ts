import { toOasOperationEntry, type OasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import type { IsSupportedOasOperationArgs } from '@skmtc/core/oasOperationTypes'
import { tanstackQueryProjections } from '@skmtc/gen-tanstack-query-supabase-zod'
import { typescriptProjections } from '@skmtc/gen-typescript'
import { zodProjections } from '@skmtc/gen-zod'
import type { EnrichmentSchema } from './enrichments.ts'
import { toEnrichmentSchema } from './enrichments.ts'
import { ShadcnForm } from './ShadcnForm.ts'
import denoJson from '../deno.json' with { type: 'json' }

/**
 * Every projection class gen-shadcn-form can insert: its own, and those of
 * the generators it inserts from.
 */
export const shadcnFormProjections: readonly DeclaredProjection[] = [
  ShadcnForm,
  ...tanstackQueryProjections,
  ...zodProjections,
  ...typescriptProjections
]

// `toPreviewModule` reads the entry's enrichments, so the entry has its type.
export const ShadcnFormEntry: OasOperationEntry<EnrichmentSchema> = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,

  projections: shadcnFormProjections,

  isSupported({ operation }: IsSupportedOasOperationArgs) {
    return (
      ['post', 'put', 'patch'].includes(operation.method) &&
      operation
        .toRequestBodySchema()
        .map(schema => schema.resolve().type === 'object')
        .valueOr(false)
    )
  },

  transform({ context, operation, variant }) {
    // Pass the variant of the run to the insert, so that the settings of
    // the form have it. Without it, each variant inserts the `main` form,
    // and the run reports success with no form for the other variants.
    context.insert({ projection: ShadcnForm, operation, variant })
  },

  toPreviewModule: ({ context, operation, variant }) => {
    const settings = context.toOperationContentSettings({ projection: ShadcnForm, operation, variant })

    return { name: settings.identifier.name, exportPath: settings.exportPath }
  },

  toEnrichmentSchema
})
