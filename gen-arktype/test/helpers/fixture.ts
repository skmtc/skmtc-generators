/** Runs the generator over the fixture of the artifact-level tests. */
import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import { documentObject } from '@skmtc/test-support/documents/fixture.arktype'
import arktypeEntry from '@skmtc/gen-arktype'

export const runFixture = () => {
  return toArtifacts({
    traceId: 'gen-arktype-e2e',
    spanId: 'fixture',
    startAt: Date.now(),
    document: { type: 'oas', value: documentObject },
    settings: { basePath: './src' },
    stackTrail: new StackTrail([]),
    silent: true,
    toGeneratorConfigMap: () => ({
      // @ts-expect-error - factory-emitted transform is monomorphic over Acc
      '@skmtc/gen-arktype': arktypeEntry
    })
  })
}
