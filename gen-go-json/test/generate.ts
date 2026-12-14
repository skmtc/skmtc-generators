import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import goJsonEntry from '../mod.ts'
import { cakeShopMainDocument } from '@skmtc/test-support'

/** Runs the generator over a document through the real pipeline. The default is Cake Shop Main. */
export const generate = (document: unknown = cakeShopMainDocument) => {
  return toArtifacts({
    traceId: 'go-json-test',
    spanId: 'go-json-test',
    // The fixture is a plain literal; the OpenAPI document type is only
    // asserted here, in test code.
    document: { type: 'oas', value: document as never },
    // The folder of the Go package, which gives the package its name.
    settings: { basePath: './orders' },
    stackTrail: new StackTrail(['go-json', 'test']),
    // The same shape the CLI's generated server uses. The cast bridges
    // the config map's caller-chosen EnrichmentType generic — test-only.
    toGeneratorConfigMap: (() => ({
      [goJsonEntry.id]: goJsonEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
