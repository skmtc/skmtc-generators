import { StackTrail, toArtifacts } from '@skmtc/core'
import pydanticEntry from '@skmtc/gen-pydantic'
import typedDictEntry from '@skmtc/gen-typeddict'
import httpxPydanticEntry from '../mod.ts'

/**
 * Runs the three generators over a document through the real pipeline, as a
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
      [typedDictEntry.id]: typedDictEntry,
      [httpxPydanticEntry.id]: httpxPydanticEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
