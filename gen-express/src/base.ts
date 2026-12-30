import { toTsParamsProjectionBase } from '@skmtc/lang-typescript'
import denoJson from '../deno.json' with { type: 'json' }
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasDocument } from '@skmtc/core/OasDocument'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { toFirstSegment } from './toFirstSegment.ts'

/** What says which app it is: the first segment of the paths of its operations. */
export type SegmentParams = {
  /** The first segment of the path: `cakes` for `/cakes/{id}`. */
  segment: string
}

type ToSegmentParamsArgs = {
  context: GenerateContextType
  operation: OasOperation
}

/** The first segments of each document: by the segment in lower case, the first spelling of it. */
const documentSegments = new WeakMap<OasDocument, Map<string, string>>()

// The first spelling is set last, so it is the one that stays.
const toSegments = ({ operations }: OasDocument): Map<string, string> =>
  new Map(operations.map(toFirstSegment).toReversed().map(segment => [segment.toLowerCase(), segment]))

/**
 * The app of an operation. Two segments that differ only in case are one
 * folder, so both get the first spelling of the document: `support-items`
 * for `/support-items` and for `/support-Items/{id}`.
 */
export const toSegmentParams = ({ context, operation }: ToSegmentParamsArgs): SegmentParams => {
  const document = context.document.value
  const segments = documentSegments.get(document) ?? toSegments(document)
  const segment = toFirstSegment(operation)

  documentSegments.set(document, segments)

  return { segment: segments.get(segment.toLowerCase()) ?? segment }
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
