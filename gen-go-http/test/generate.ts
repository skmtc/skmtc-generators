import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import goJsonEntry from '@skmtc/gen-go-json'
import goHttpEntry from '../mod.ts'

/**
 * Runs both generators over a document through the real pipeline, as a
 * project that installs the SDK generator and its model generator does.
 */
export const generate = (document: unknown) => {
  return toArtifacts({
    traceId: 'go-http-test',
    spanId: 'go-http-test',
    // The document is a plain literal; its type is only asserted here.
    document: { type: 'oas', value: document as never },
    // The folder of the Go package, which gives the package its name.
    settings: { basePath: './api' },
    stackTrail: new StackTrail(['go-http', 'test']),
    // The cast bridges the config map's caller-chosen EnrichmentType
    // generic — test-only.
    toGeneratorConfigMap: (() => ({
      [goJsonEntry.id]: goJsonEntry,
      [goHttpEntry.id]: goHttpEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
