import { camelCase } from '@skmtc/core/strings'
import { toKtModelProjectionBase } from '@skmtc/lang-kotlin'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import { toModelExportPathInPackage } from './lib.ts'
import { toModelShape } from './shape.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

// SLOT(naming): PascalCase from refName ONLY — deterministic, never
// construction-dependent. Kotlin declarations are PascalCase.
const toModelClassName = (refName: string): string => {
  return camelCase(refName, { upperFirst: true })
}

export const KotlinJacksonBase = toKtModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  // The model's `name` enrichment, or a name from `refName`. `ref.refPath` is
  // passed too and is not read by default.
  toIdentifierName({ ref, enrichments }): string {
    return enrichments.subject
      .map(({ name }) => name)
      .valueOrElse(() => toModelClassName(ref.refName))
  },

  // SLOT(identifier-kind): unlike TypeScript, Kotlin's kind depends on the
  // schema's SHAPE (data class vs enum class vs typealias), so this reads
  // context. It runs only on cache-miss; the NAME above stays pure.
  toIdentifierType: (ref, context) => ({
    type: toModelShape(context, ref),
  }),

  // SLOT(export-path): the directory segments ARE the Kotlin package,
  // which comes from the REQUIRED generator-scope basePackage enrichment.
  // Same formula as gen-kotlin-spring's files (lib.ts `toExportPathInPackage`).
  // `this` is this base's config, so the file follows the base's own name. A projection
  // that overrides toIdentifierName keeps this file unless it overrides toExportPath too.
  toExportPath({ ref, enrichments, variant, toWorkspacePath }): WorkspacePath {
    return toWorkspacePath(
      toModelExportPathInPackage(
        enrichments.generator.basePackage,
        this.toIdentifierName({ ref, enrichments, variant }),
      ),
    )
  },
})
