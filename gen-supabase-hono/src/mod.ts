import invariant from 'tiny-invariant'
import { SupabaseHono } from './SupabaseHono.ts'
import { toOasOperationEntry, type OasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import type { Method } from '@skmtc/core/Method'
import { zodProjections } from '@skmtc/gen-zod'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import denoJson from '../deno.json' with { type: 'json' }

/** The methods Hono has an `app.<method>` route method for. */
const honoMethods: readonly Method[] = ['get', 'put', 'post', 'delete', 'options', 'patch']

// `transform` reads the entry's enrichments, so the entry has its type.
export const supabaseHonoEntry: OasOperationEntry<EnrichmentSchema> = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: [SupabaseHono, ...zodProjections],
  isSupported({ operation }) {
    return honoMethods.includes(operation.method)
  },
  transform: ({ context, operation, variant }) => {
    const enrichments = supabaseHonoEntry.toEnrichments({ context, operation, variant })
    const app =
      context.findDefinition({
        name: 'app',
        exportPath: SupabaseHono.toExportPath({ operation, enrichments, variant })
      }) ?? context.insertOperation({ projection: SupabaseHono, operation, variant }).definition

    invariant(app?.value instanceof SupabaseHono, 'app must be an instance of SupabaseHono')

    app.value.append(operation)
  }
})
