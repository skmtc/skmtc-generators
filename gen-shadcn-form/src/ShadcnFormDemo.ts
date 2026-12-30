import type { ToOasOperationExportPathArgs } from '@skmtc/core/oasOperationTypes'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { ShadcnFormBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

type ExportPathArgs = ToOasOperationExportPathArgs<EnrichmentSchema>

/** The demo page: the one file that imports each form. */
export class ShadcnFormDemo extends ShadcnFormBase {
  static override toExportPath = ({ toWorkspacePath }: ExportPathArgs): WorkspacePath =>
    toWorkspacePath('@/demo.tsx', { suffix: false })
}
