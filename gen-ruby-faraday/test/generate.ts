import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import rubyDataEntry from '@skmtc/gen-ruby-data'
import rubyFaradayEntry from '../mod.ts'

/**
 * Runs both generators over a document through the real pipeline, as a
 * project that installs the SDK generator and its model generator does.
 */
export const generate = (document: unknown) => {
  return toArtifacts({
    traceId: 'ruby-faraday-test',
    spanId: 'ruby-faraday-test',
    // The document is a plain literal; its type is only asserted here.
    document: { type: 'oas', value: document as never },
    // The folder of the Ruby module, which gives the module its name.
    settings: { basePath: './pet_store' },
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
