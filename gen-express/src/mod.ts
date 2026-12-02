import invariant from 'tiny-invariant'
import { ExpressApp } from './ExpressApp.ts'
import { toOasOperationEntry, type OasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import type { Method } from '@skmtc/core/Method'
import { valibotProjections } from '@skmtc/gen-valibot'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import denoJson from '../deno.json' with { type: 'json' }

/** The methods Express has an `app.<method>` route method for. */
const expressMethods: readonly Method[] = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']

// `transform` reads the entry's enrichments, so the entry has its type.
export const expressEntry: OasOperationEntry<EnrichmentSchema> = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: [ExpressApp, ...valibotProjections],
  isSupported({ operation }) {
    return expressMethods.includes(operation.method)
  },
  transform: ({ context, operation, variant }) => {
    const enrichments = expressEntry.toEnrichments({ context, operation, variant })
    const app =
      context.findDefinition({
        name: 'app',
        exportPath: ExpressApp.toExportPath({ operation, enrichments, variant })
      }) ?? context.insertOperation({ projection: ExpressApp, operation, variant }).definition

    invariant(app?.value instanceof ExpressApp, 'app must be an instance of ExpressApp')

    app.value.append(operation)
  }
})
