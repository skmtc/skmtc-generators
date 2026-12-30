import type { ToModelExportPathArgs } from '@skmtc/core/modelTypes'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { BARREL_PATH, EffectBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import type { EffectSchemaOptions } from './options.ts'

type ExportPathArgs = ToModelExportPathArgs<EnrichmentSchema, EffectSchemaOptions>

/**
 * The barrel of the schemas: the one file that exports each schema again,
 * so a project imports any of them from one place.
 *
 * ```ts
 * export { User } from './user.generated.ts'
 * ```
 */
export class EffectBarrel extends EffectBase {
  static override toExportPath = ({ toWorkspacePath }: ExportPathArgs): WorkspacePath =>
    toWorkspacePath(BARREL_PATH, { suffix: false })
}
