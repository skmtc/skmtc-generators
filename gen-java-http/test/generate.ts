import { StackTrail } from '@skmtc/core/StackTrail'
import type { SkipPaths } from '@skmtc/core/Settings'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import jacksonEntry from '@skmtc/gen-java-jackson'
import javaHttpEntry from '../mod.ts'

/**
 * Runs both generators over a document through the real pipeline, as a
 * project that installs the SDK generator and its model generator does.
 * The SDK generator leaves out the operations of `skip`.
 */
export const generate = (document: unknown, skip: SkipPaths = {}) => {
  return toArtifacts({
    traceId: 'java-http-test',
    spanId: 'java-http-test',
    // The document is a plain literal; its type is only asserted here.
    document: { type: 'oas', value: document as never },
    // The folder of the Java package, which gives the package its name. A
    // public type is in the file of its name, so the files get no suffix.
    settings: { basePath: './api', generatedSuffix: '', skip: [{ [javaHttpEntry.id]: skip }] },
    stackTrail: new StackTrail(['java-http', 'test']),
    // The cast bridges the config map's caller-chosen EnrichmentType
    // generic — test-only.
    toGeneratorConfigMap: (() => ({
      [jacksonEntry.id]: jacksonEntry,
      [javaHttpEntry.id]: javaHttpEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
