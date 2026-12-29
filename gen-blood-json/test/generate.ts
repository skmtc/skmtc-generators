import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import bloodJsonEntry from '../mod.ts'

/** Runs the generator over a document through the real pipeline. */
export const generate = (document: unknown) => {
  return toArtifacts({
    traceId: 'blood-json-test',
    spanId: 'blood-json-test',
    // The OpenAPI document type is only asserted here, in test code.
    document: { type: 'oas', value: document as never },
    // The folder of the Blood namespace that holds the models.
    settings: {
      basePath: './shop',
      generatedSuffix: '',
      // Blood has no intersection of types, so the parser merges each `allOf`.
      parse: { intersections: 'merge' },
    },
    stackTrail: new StackTrail(['blood-json', 'test']),
    // The same shape the CLI's generated server uses. The cast bridges
    // the config map's caller-chosen EnrichmentType generic — test-only.
    toGeneratorConfigMap: (() => ({
      [bloodJsonEntry.id]: bloodJsonEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
