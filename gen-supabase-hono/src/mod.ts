import { SupabaseHono } from './SupabaseHono.ts'
import { toOasOperationEntry, type OasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import type { Method } from '@skmtc/core/Method'
import { zodProjections } from '@skmtc/gen-zod'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import { toFirstSegment } from './toFirstSegment.ts'
import denoJson from '../deno.json' with { type: 'json' }

/** The methods Hono has an `app.<method>` route method for. */
const honoMethods: readonly Method[] = ['get', 'put', 'post', 'delete', 'options', 'patch']

// `transform` reads the entry's enrichments, so the entry has its type.
export const supabaseHonoEntry: OasOperationEntry<EnrichmentSchema> = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  // The app has no subject, so it is not in this list.
  projections: [...zodProjections],
  isSupported({ operation }) {
    return honoMethods.includes(operation.method)
  },
  transform: ({ context, operation }) => {
    context.insert({ projection: SupabaseHono, params: { segment: toFirstSegment(operation) } }).toValue().append(operation)
  }
})
