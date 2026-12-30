import { camelCase, capitalize } from '@skmtc/core/strings'
import { toMethodVerb } from '@skmtc/core/naming'
import { withVariant } from '@skmtc/core/withVariant'
import { sanitizeIdentifier, toTsOasOperationProjectionBase } from '@skmtc/lang-typescript'
import type { EnrichmentSchema } from './enrichments.ts'
import denoJson from '../deno.json' with { type: 'json' }
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

export const ShadcnFormBase = toTsOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  toIdentifierName({ operation, variant }): string {
    const verb = capitalize(toMethodVerb(operation.method))
    const base = `${verb}${camelCase(operation.path, { upperFirst: true })}Form`

    // `withVariant` returns `base` unchanged for `'main'` (no suffix)
    // and appends a PascalCased variant suffix otherwise. Internal
    // sibling Projections derive their fallbackName from
    // `settings.identifier.name`, so the variant suffix flows through
    // every model name the form constructs.
    return sanitizeIdentifier(withVariant(base, variant))
  },

  toIdentifierType: () => ({ type: 'variable' }),

  // `this` is this base's config, so the file follows the base's own name. A projection
  // that overrides toIdentifierName keeps this file unless it overrides toExportPath too.
  toExportPath({ operation, enrichments, variant, toWorkspacePath }): WorkspacePath {
    const name = this.toIdentifierName({ operation, enrichments, variant })

    return toWorkspacePath(`@/forms/${name}.generated.tsx`)
  }
})
