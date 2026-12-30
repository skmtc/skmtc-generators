import { toOasOperationEntry, type OasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { isListResponse, tanstackQueryProjections, toListKeyAndItem } from '@skmtc/gen-tanstack-query-supabase-zod'
import { typescriptProjections } from '@skmtc/gen-typescript'
import { ShadcnSelectField } from './ShadcnSelectField.ts'
import { ShadcnSelectFieldProps } from './ShadcnSelectFieldProps.ts'
import { ShadcnSelectInput } from './ShadcnSelectInput.ts'
import { ShadcnSelectApiBase } from './base.ts'
import denoJson from '../deno.json' with { type: 'json' }

/** Whether the items of the list have an `id` that can be the value of an option: a text or a number. */
const hasOptionId = (operation: OasOperation): boolean => {
  const item = toListKeyAndItem(operation).schema.resolve()
  const id = item.type === 'object' ? item.properties.id?.resolve() : undefined

  return id?.type === 'string' || id?.type === 'integer' || id?.type === 'number'
}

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

  isSupported: ({ operation }) => operation.method === 'get' && isListResponse(operation) && hasOptionId(operation),

  transform: ({ context, operation, variant }) => {
    context.insert({ projection: ShadcnSelectField, operation, variant })
  },

  toPreviewModule: ({ context, operation, variant }) => {
    const settings = context.toOperationContentSettings({ projection: ShadcnSelectApiBase, operation, variant })

    return { name: settings.identifier.name, exportPath: settings.exportPath }
  }
})
