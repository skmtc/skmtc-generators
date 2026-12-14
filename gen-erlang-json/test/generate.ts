import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import erlangJsonEntry from '../mod.ts'
import { fixture } from '@skmtc/test-support/documents/fixtures.erlang-json'

type RunSettings = Parameters<typeof toArtifacts>[0]['settings']

/**
 * The settings of an Erlang project: the `src` folder of the application,
 * and no suffix, because the name of a file is the name of its module.
 */
export const settings: RunSettings = {
  basePath: './orders/src',
  generatedSuffix: '',
}

/** Runs the generator over a document through the real pipeline. */
export const generate = (
  document: unknown = fixture,
  runSettings: RunSettings = settings,
) => {
  return toArtifacts({
    traceId: 'erlang-json-test',
    spanId: 'erlang-json-test',
    // The fixture is a plain literal; the OpenAPI document type is only
    // asserted here, in test code.
    document: { type: 'oas', value: document as never },
    settings: runSettings,
    stackTrail: new StackTrail(['erlang-json', 'test']),
    // The same shape the CLI's generated server uses. The cast bridges
    // the config map's caller-chosen EnrichmentType generic — test-only.
    toGeneratorConfigMap: (() => ({
      [erlangJsonEntry.id]: erlangJsonEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
