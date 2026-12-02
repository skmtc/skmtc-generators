import { decapitalize } from '@skmtc/core/strings'
import { toEndpointName } from '@skmtc/core/naming'
import { sanitizeIdentifier, toTsOasOperationProjectionBase } from '@skmtc/lang-typescript'
import type { EnrichmentSchema } from './enrichments.ts'
import denoJson from '../deno.json' with { type: 'json' }

export const FetchBase = toTsOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  toIdentifierName({ operation }): string {
    return sanitizeIdentifier(decapitalize(toEndpointName(operation)))
  },

  toIdentifierType: () => ({ type: 'variable' }),

  // `this` is this base's config, so the file follows the base's own name. A projection
  // that overrides toIdentifierName keeps this file unless it overrides toExportPath too.
  toExportPath({ operation, enrichments, variant }): string {
    const name = this.toIdentifierName({ operation, enrichments, variant })

    return `@/fetch/${name}.generated.ts`
  }
})
