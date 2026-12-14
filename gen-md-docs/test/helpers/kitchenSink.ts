import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import { kitchenSinkDocument } from '@skmtc/test-support/documents/kitchenSink.md-docs'
import { mdDocsEntry } from '../../src/mod.ts'
import { mdTypesEntry } from '@skmtc/gen-md-types'

export const kitchenSinkBasePath = 'api'

/** Run the generator over the kitchen-sink document; with `onArtifact`, file by file as each is complete. */
export const runKitchenSink = (onArtifact?: (path: string, content: string) => void) =>
  toArtifacts({
    traceId: 'kitchen-sink',
    spanId: 'run',
    startAt: Date.now(),
    document: { type: 'oas', value: kitchenSinkDocument },
    // As the skmtc-md-docs stack runs: documents keep their `.md` names, which
    // the hub's deep index uses as chunk ids.
    settings: { basePath: kitchenSinkBasePath, generatedSuffix: '' },
    stackTrail: new StackTrail([]),
    silent: true,
    toGeneratorConfigMap: () => ({
      // @ts-expect-error - factory-emitted transform is monomorphic over Acc
      '@skmtc/gen-md-docs': mdDocsEntry,
      // @ts-expect-error - factory-emitted transform is monomorphic over Acc
      '@skmtc/gen-md-types': mdTypesEntry
    }),
    onArtifact
  })
