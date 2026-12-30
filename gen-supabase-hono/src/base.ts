import { toTsParamsProjectionBase } from '@skmtc/lang-typescript'
import denoJson from '../deno.json' with { type: 'json' }
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { toFirstSegment } from './toFirstSegment.ts'

/**
 * What says which app it is: the first segment of the paths of its
 * operations, as the first operation of the app spells it.
 */
export type SegmentParams = {
  /** The first segment of the path: `cakes` for `/cakes/{id}`. */
  segment: string
}

// One app for each first segment. It has no subject: each operation of
// the segment adds its route to it.
export const SupabaseHonoBase = toTsParamsProjectionBase<SegmentParams>({
  id: denoJson.name,

  toIdentifierName(): string {
    return 'app'
  },

  toIdentifierType: () => ({ type: 'variable' }),

  toExportPath({ params, toWorkspacePath }): WorkspacePath {
    return toWorkspacePath(`@/${params.segment}/api.generated.ts`)
  }
})

/** What says which app an operation is in. */
type ToSegmentParamsArgs = {
  context: GenerateContextType
  operation: OasOperation
}

/**
 * The params of the app of an operation. Two segments that differ only in
 * case are one folder, and the engine gives both the path that the run asked
 * for first. When the run has an app in that file, both get the params of
 * that app: `support-items` for `/support-items` and then for
 * `/support-Items/{id}`. The entry never asks for an operation that the run
 * leaves out, so such an operation does not spell the folder.
 */
export const toSegmentParams = ({ context, operation }: ToSegmentParamsArgs): SegmentParams => {
  const params: SegmentParams = { segment: toFirstSegment(operation) }
  const { identifier, exportPath } = context.toParamsContentSettings({ projection: SupabaseHonoBase, params })
  const app = context.findDefinition({ name: identifier.name, exportPath })?.value

  return app instanceof SupabaseHonoBase ? app.params : params
}
