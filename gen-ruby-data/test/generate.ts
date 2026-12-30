import type { ClientSettings } from '@skmtc/core/Settings'
import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import rubyDataEntry from '../mod.ts'
import { fixture } from '@skmtc/test-support/documents/fixtures.ruby-data'

/** Runs the generator over a document through the real pipeline. */
export const generate = (
  document: unknown = fixture,
  settings: ClientSettings = {},
) => {
  return toArtifacts({
    traceId: 'ruby-data-test',
    spanId: 'ruby-data-test',
    // The fixture is a plain literal; the OpenAPI document type is only
    // asserted here, in test code.
    document: { type: 'oas', value: document as never },
    // The folder of the Ruby module, which gives the module its name.
    settings: { basePath: './orders', ...settings },
    stackTrail: new StackTrail(['ruby-data', 'test']),
    // The same shape the CLI's generated server uses. The cast bridges
    // the config map's caller-chosen EnrichmentType generic — test-only.
    toGeneratorConfigMap: (() => ({
      [rubyDataEntry.id]: rubyDataEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
