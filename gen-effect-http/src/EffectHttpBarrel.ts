import type { ToOasOperationExportPathArgs } from '@skmtc/core/oasOperationTypes'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { BARREL_PATH, EffectHttpBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

type ExportPathArgs = ToOasOperationExportPathArgs<EnrichmentSchema>

/**
 * The barrel of the endpoints: the one file that exports each endpoint
 * again, with the schemas that are in its file.
 *
 * ```ts
 * export { createApiSearch } from './createApiSearch.generated.ts'
 * ```
 */
export class EffectHttpBarrel extends EffectHttpBase {
  static override toExportPath = ({ toWorkspacePath }: ExportPathArgs): WorkspacePath =>
    toWorkspacePath(BARREL_PATH, { suffix: false })
}
