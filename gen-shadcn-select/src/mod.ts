import { toOasOperationEntry, type OasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import { isListResponse, tanstackQueryProjections } from '@skmtc/gen-tanstack-query-supabase-zod'
import { typescriptProjections } from '@skmtc/gen-typescript'
import { ShadcnSelectField } from './ShadcnSelectField.ts'
import { ShadcnSelectFieldProps } from './ShadcnSelectFieldProps.ts'
import { ShadcnSelectInput } from './ShadcnSelectInput.ts'
import { ShadcnSelectApiBase } from './base.ts'
import denoJson from '../deno.json' with { type: 'json' }

/**
 * Every projection class gen-shadcn-select can insert: its own, and those of
 * the generators it inserts from.
 */
export const shadcnSelectProjections: readonly DeclaredProjection[] = [
  ShadcnSelectField,
  ShadcnSelectFieldProps,
  ShadcnSelectInput,
  ...tanstackQueryProjections,
  ...typescriptProjections
]

// `toPreviewModule` reads the entry's enrichments, so the entry has its type.
export const ShadcnSelectApiEntry: OasOperationEntry<EnrichmentSchema> = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,

  toEnrichmentSchema,

  projections: shadcnSelectProjections,

  isSupported: ({ operation }) => operation.method === 'get' && isListResponse(operation),

  transform: ({ context, operation, variant }) => {
    context.insert({ projection: ShadcnSelectField, operation, variant })
  },

  toPreviewModule: ({ context, operation, variant }) => {
    const settings = context.toOperationContentSettings({ projection: ShadcnSelectApiBase, operation, variant })

    return { name: settings.identifier.name, exportPath: settings.exportPath }
  }
})
