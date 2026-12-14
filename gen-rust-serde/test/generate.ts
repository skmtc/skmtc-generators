import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import rsSerdeEntry from '../mod.ts'
import { fixture } from '@skmtc/test-support/documents/fixtures.rust-serde'

/** Runs the generator over a document through the real pipeline. */
export const generate = (document: unknown = fixture, generatedSuffix = '') => {
  return toArtifacts({
    traceId: 'rust-serde-test',
    spanId: 'rust-serde-test',
    // The fixture is a plain literal; the OpenAPI document type is only
    // asserted here, in test code.
    document: { type: 'oas', value: document as never },
    // The folder of the Rust module that holds the models.
    settings: { basePath: './models', generatedSuffix },
    stackTrail: new StackTrail(['rust-serde', 'test']),
    // The same shape the CLI's generated server uses. The cast bridges
    // the config map's caller-chosen EnrichmentType generic — test-only.
    toGeneratorConfigMap: (() => ({
      [rsSerdeEntry.id]: rsSerdeEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
