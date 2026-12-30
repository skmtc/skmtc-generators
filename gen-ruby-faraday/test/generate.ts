import { StackTrail } from '@skmtc/core/StackTrail'
import type { SkipPaths } from '@skmtc/core/Settings'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import rubyDataEntry from '@skmtc/gen-ruby-data'
import rubyFaradayEntry from '../mod.ts'

/**
 * Runs both generators over a document through the real pipeline, as a
 * project that installs the SDK generator and its model generator does.
 * The SDK generator leaves out the operations of `skip`.
 */
export const generate = (document: unknown, skip: SkipPaths = {}) => {
  return toArtifacts({
    traceId: 'ruby-faraday-test',
    spanId: 'ruby-faraday-test',
    // The document is a plain literal; its type is only asserted here.
    document: { type: 'oas', value: document as never },
    // The folder of the Ruby module, which gives the module its name.
    settings: { basePath: './pet_store', skip: [{ [rubyFaradayEntry.id]: skip }] },
    stackTrail: new StackTrail(['ruby-faraday', 'test']),
    // The cast bridges the config map's caller-chosen EnrichmentType
    // generic — test-only.
    toGeneratorConfigMap: (() => ({
      [rubyDataEntry.id]: rubyDataEntry,
      [rubyFaradayEntry.id]: rubyFaradayEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
