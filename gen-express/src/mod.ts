import { ExpressApp } from './ExpressApp.ts'
import { toOasOperationEntry, type OasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import type { Method } from '@skmtc/core/Method'
import { valibotProjections } from '@skmtc/gen-valibot'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import { toFirstSegment } from './toFirstSegment.ts'
import denoJson from '../deno.json' with { type: 'json' }

/** The methods Express has an `app.<method>` route method for. */
const expressMethods: readonly Method[] = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']

// `transform` reads the entry's enrichments, so the entry has its type.
export const expressEntry: OasOperationEntry<EnrichmentSchema> = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  // The app has no subject, so it is not in this list.
  projections: [...valibotProjections],
  isSupported({ operation }) {
    return expressMethods.includes(operation.method)
  },
  transform: ({ context, operation }) => {
    context.insert({ projection: ExpressApp, params: { segment: toFirstSegment(operation) } }).toValue().append(operation)
  }
})
