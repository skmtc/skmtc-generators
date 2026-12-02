import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import erlangJsonEntry from '@skmtc/gen-erlang-json'
import erlangHttpcEntry from '../mod.ts'

type RunSettings = Parameters<typeof toArtifacts>[0]['settings']

/**
 * The settings of an Erlang project: the `src` folder of the application,
 * and no suffix, because the name of a file is the name of its module.
 */
export const settings: RunSettings = {
  basePath: './petstore/src',
  generatedSuffix: '',
}

/**
 * Runs both generators over a document through the real pipeline, as a
 * project that installs the SDK generator and its model generator does.
 */
export const generate = (
  document: unknown,
  runSettings: RunSettings = settings,
) => {
  return toArtifacts({
    traceId: 'erlang-httpc-test',
    spanId: 'erlang-httpc-test',
    // The document is a plain literal; its type is only asserted here.
    document: { type: 'oas', value: document as never },
    settings: runSettings,
    stackTrail: new StackTrail(['erlang-httpc', 'test']),
    // The cast bridges the config map's caller-chosen EnrichmentType
    // generic — test-only.
    toGeneratorConfigMap: (() => ({
      [erlangJsonEntry.id]: erlangJsonEntry,
      [erlangHttpcEntry.id]: erlangHttpcEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
