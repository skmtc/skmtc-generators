import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import csStjEntry from '../mod.ts'
import { fixture } from '@skmtc/test-support/documents/fixtures.csharp-stj'

/** Runs the generator over a document through the real pipeline. */
export const generate = (document: unknown = fixture) => {
  return toArtifacts({
    traceId: 'csharp-stj-test',
    spanId: 'csharp-stj-test',
    // The fixture is a plain literal; the OpenAPI document type is only
    // asserted here, in test code.
    document: { type: 'oas', value: document as never },
    // The folder of the C# project, which gives the namespace its name.
    settings: { basePath: './Orders' },
    stackTrail: new StackTrail(['csharp-stj', 'test']),
    // The same shape the CLI's generated server uses. The cast bridges
    // the config map's caller-chosen EnrichmentType generic — test-only.
    toGeneratorConfigMap: (() => ({
      [csStjEntry.id]: csStjEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
