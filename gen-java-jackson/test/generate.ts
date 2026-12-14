import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import jacksonEntry from '../mod.ts'
import { fixture } from '@skmtc/test-support/documents/fixtures.java-jackson'

type RunSettings = Parameters<typeof toArtifacts>[0]['settings']

/**
 * The settings of a Java project: the folder of the Java package, which
 * gives the package its name. A public type is in the file of its name,
 * so the files get no suffix.
 */
export const settings: RunSettings = {
  basePath: './orders',
  generatedSuffix: '',
}

/** Runs the generator over a document through the real pipeline. */
export const generate = (
  document: unknown = fixture,
  runSettings: RunSettings = settings,
) => {
  return toArtifacts({
    traceId: 'java-jackson-test',
    spanId: 'java-jackson-test',
    // The fixture is a plain literal; the OpenAPI document type is only
    // asserted here, in test code.
    document: { type: 'oas', value: document as never },
    settings: runSettings,
    stackTrail: new StackTrail(['java-jackson', 'test']),
    // The same shape the CLI's generated server uses. The cast bridges
    // the config map's caller-chosen EnrichmentType generic — test-only.
    toGeneratorConfigMap: (() => ({
      [jacksonEntry.id]: jacksonEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
