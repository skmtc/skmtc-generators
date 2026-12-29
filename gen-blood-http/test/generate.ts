import type { ClientSettings } from '@skmtc/core/Settings'
import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import bloodJsonEntry from '@skmtc/gen-blood-json'
import bloodHttpEntry from '../mod.ts'

/** Runs both generators over a document, as a project that installs the SDK generator does. */
export const generate = (document: unknown, settings: ClientSettings = { generatedSuffix: '' }) => {
  return toArtifacts({
    traceId: 'blood-http-test',
    spanId: 'blood-http-test',
    // The OpenAPI document type is only asserted here, in test code.
    document: { type: 'oas', value: document as never },
    // The folder of the Blood namespace that holds the SDK.
    settings: {
      basePath: './shop',
      ...settings,
      // Blood has no intersection of types, so the parser merges each `allOf`.
      parse: { intersections: 'merge' },
    },
    stackTrail: new StackTrail(['blood-http', 'test']),
    // The same shape the CLI's generated server uses. The cast bridges
    // the config map's caller-chosen EnrichmentType generic — test-only.
    toGeneratorConfigMap: (() => ({
      [bloodJsonEntry.id]: bloodJsonEntry,
      [bloodHttpEntry.id]: bloodHttpEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
