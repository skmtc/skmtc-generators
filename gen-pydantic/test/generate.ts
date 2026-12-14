import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import pydanticEntry from '../mod.ts'
import { cakeShopMainDocument } from '@skmtc/test-support'

/** Runs the generator over a document through the real pipeline. The default is Cake Shop Main. */
export const generate = (entry = pydanticEntry, document: unknown = cakeShopMainDocument) => {
  return toArtifacts({
    traceId: 'pydantic-test',
    spanId: 'pydantic-test',
    // The fixture is a plain literal; the OpenAPI document type is only
    // asserted here, in test code.
    document: { type: 'oas', value: document as never },
    // Python reads a dot in a file name as a package, so the suffix is off.
    settings: { generatedSuffix: '' },
    stackTrail: new StackTrail(['pydantic', 'test']),
    // The same shape the CLI's generated server uses. The cast bridges
    // the config map's caller-chosen EnrichmentType generic — test-only.
    toGeneratorConfigMap: (() => ({
      [entry.id]: entry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
