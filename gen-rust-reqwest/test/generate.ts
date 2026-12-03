import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import rsSerdeEntry from '@skmtc/gen-rust-serde'
import rsReqwestEntry from '../mod.ts'

/**
 * Runs both generators over a document through the real pipeline, as a
 * project that installs the SDK generator and its model generator does.
 */
export const generate = (document: unknown, generatedSuffix = '') => {
  return toArtifacts({
    traceId: 'rust-reqwest-test',
    spanId: 'rust-reqwest-test',
    // The document is a plain literal; its type is only asserted here.
    document: { type: 'oas', value: document as never },
    // The folder of the Rust module that holds the SDK.
    settings: { basePath: './api', generatedSuffix },
    stackTrail: new StackTrail(['rust-reqwest', 'test']),
    // The cast bridges the config map's caller-chosen EnrichmentType
    // generic — test-only.
    toGeneratorConfigMap: (() => ({
      [rsSerdeEntry.id]: rsSerdeEntry,
      [rsReqwestEntry.id]: rsReqwestEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
