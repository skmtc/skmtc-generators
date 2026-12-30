import { toTsParamsProjectionBase } from '@skmtc/lang-typescript'
import denoJson from '../deno.json' with { type: 'json' }
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** What says which app it is: the first segment of the paths of its operations. */
export type SegmentParams = {
  /** The first segment of the path: `cakes` for `/cakes/{id}`. */
  segment: string
}

// One app for each first segment. It has no subject: each operation of
// the segment adds its route to it.
export const ExpressAppBase = toTsParamsProjectionBase<SegmentParams>({
  id: denoJson.name,

  toIdentifierName(): string {
    return 'app'
  },

  toIdentifierType: () => ({ type: 'variable' }),

  toExportPath({ params, toWorkspacePath }): WorkspacePath {
    return toWorkspacePath(`@/${params.segment}/routes.generated.ts`)
  }
})
