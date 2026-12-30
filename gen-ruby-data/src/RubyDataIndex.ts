import type { ToModelExportPathArgs } from '@skmtc/core/modelTypes'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { MODELS_FOLDER, RubyDataBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

type ExportPathArgs = ToModelExportPathArgs<EnrichmentSchema>

/**
 * The file that names the file of each model, so that a program loads one
 * file and reads any model: `models.generated.rb`.
 */
export class RubyDataIndex extends RubyDataBase {
  static override toExportPath = ({ toWorkspacePath }: ExportPathArgs): WorkspacePath =>
    toWorkspacePath(`@/${MODELS_FOLDER}.rb`)
}
