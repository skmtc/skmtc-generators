import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import swiftCodableEntry from '../mod.ts'
import { fixture } from '@skmtc/test-support/documents/fixtures.swift-codable'

/** Runs the generator over a document through the real pipeline. */
export const generate = (document: unknown = fixture) => {
  return toArtifacts({
    traceId: 'swift-codable-test',
    spanId: 'swift-codable-test',
    // The fixture is a plain literal; the OpenAPI document type is only
    // asserted here, in test code.
    document: { type: 'oas', value: document as never },
    // The folder of the Swift module.
    settings: { basePath: './Sources/Orders' },
    stackTrail: new StackTrail(['swift-codable', 'test']),
    // The same shape the CLI's generated server uses. The cast bridges
    // the config map's caller-chosen EnrichmentType generic — test-only.
    toGeneratorConfigMap: (() => ({
      [swiftCodableEntry.id]: swiftCodableEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
