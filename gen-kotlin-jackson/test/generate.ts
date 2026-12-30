import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import jacksonEntry from '../mod.ts'

/** The fixture of `mod.test.ts`. */
export const fixture: unknown = JSON.parse(
  Deno.readTextFileSync(new URL('../../test-support/documents/orders.kotlin-jackson.json', import.meta.url))
)

/**
 * Runs the generator over a document through the real pipeline, with the
 * package of `mod.test.ts`: `basePackage` has no default.
 */
export const generate = (document: unknown = fixture) => {
  return toArtifacts({
    traceId: 'kotlin-jackson-test',
    spanId: 'kotlin-jackson-test',
    // The document is a plain literal; its type is only asserted here.
    document: { type: 'oas', value: document as never },
    settings: {
      basePath: '.',
      enrichments: {
        [jacksonEntry.id]: { _generator: { basePackage: 'com.example.models' } }
      }
    },
    stackTrail: new StackTrail(['kotlin-jackson', 'test']),
    // The cast bridges the config map's caller-chosen EnrichmentType
    // generic — test-only.
    toGeneratorConfigMap: (() => ({
      [jacksonEntry.id]: jacksonEntry
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true
  })
}
