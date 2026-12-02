import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import pydanticEntry from '@skmtc/gen-pydantic'
import httpxPydanticEntry from '../mod.ts'

/**
 * Runs both generators over a document through the real pipeline, as a
 * project that installs the SDK generator and its model generator does.
 */
export const generate = (document: unknown) => {
  return toArtifacts({
    traceId: 'httpx-pydantic-test',
    spanId: 'httpx-pydantic-test',
    // The document is a plain literal; its type is only asserted here.
    document: { type: 'oas', value: document as never },
    // Python reads a dot in a file name as a package, so the suffix is off.
    settings: { generatedSuffix: '' },
    stackTrail: new StackTrail(['httpx-pydantic', 'test']),
    // The cast bridges the config map's caller-chosen EnrichmentType
    // generic — test-only.
    toGeneratorConfigMap: (() => ({
      [pydanticEntry.id]: pydanticEntry,
      [httpxPydanticEntry.id]: httpxPydanticEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
