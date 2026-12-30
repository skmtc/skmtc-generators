import { decapitalize, camelCase } from '@skmtc/core/strings'
import { sanitizeIdentifier, toTsModelProjectionBase } from '@skmtc/lang-typescript'
import type { EnrichmentSchema } from './enrichments.ts'
import denoJson from '../deno.json' with { type: 'json' }
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

export const ArktypeBase = toTsModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  // The model's `name` enrichment, or a name from `refName`. `ref.refPath` is
  // passed too and is not read by default.
  toIdentifierName({ ref, enrichments }): string {
    return enrichments.subject
      .map(({ name }) => name)
      .valueOrElse(() => sanitizeIdentifier(decapitalize(camelCase(ref.refName))))
  },

  toIdentifierType: () => ({ type: 'variable' }),

  // `this` is this base's config, so the file follows the base's own name. A projection
  // that overrides toIdentifierName keeps this file unless it overrides toExportPath too.
  toExportPath({ ref, enrichments, variant, toWorkspacePath }): WorkspacePath {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return toWorkspacePath(`@/types/${decapitalize(name)}.generated.ts`)
  }
})