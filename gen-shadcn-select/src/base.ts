import { camelCase } from '@skmtc/core/strings'
import { sanitizeIdentifier, toTsOasOperationProjectionBase } from '@skmtc/lang-typescript'
import type { EnrichmentSchema } from './enrichments.ts'
import denoJson from '../deno.json' with { type: 'json' }
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

export const ShadcnSelectApiBase = toTsOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  toIdentifierName({ operation }): string {
    // Variants-unaware: keep the existing single-variant naming. The
    // engine still passes a variant arg (always 'main' for unconfigured
    // peers); we ignore it here.
    const name = `${camelCase(operation.path, { upperFirst: true })}Select`

    return sanitizeIdentifier(name)
  },

  toIdentifierType: () => ({ type: 'variable' }),

  // `this` is this base's config, so the file follows the base's own name. A projection
  // that overrides toIdentifierName keeps this file unless it overrides toExportPath too.
  toExportPath({ operation, enrichments, variant, toWorkspacePath }): WorkspacePath {
    const name = this.toIdentifierName({ operation, enrichments, variant })

    return toWorkspacePath(`@/inputs/${name}.generated.tsx`)
  }
})
