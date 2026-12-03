import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import swiftCodableEntry from '@skmtc/gen-swift-codable'
import swiftUrlSessionEntry from '../mod.ts'

/**
 * Runs both generators over a document through the real pipeline, as a
 * project that installs the SDK generator and its model generator does.
 */
export const generate = (document: unknown) => {
  return toArtifacts({
    traceId: 'swift-urlsession-test',
    spanId: 'swift-urlsession-test',
    // The document is a plain literal; its type is only asserted here.
    document: { type: 'oas', value: document as never },
    // The folder of the Swift module.
    settings: { basePath: './Sources/PetStore' },
    stackTrail: new StackTrail(['swift-urlsession', 'test']),
    // The cast bridges the config map's caller-chosen EnrichmentType
    // generic — test-only.
    toGeneratorConfigMap: (() => ({
      [swiftCodableEntry.id]: swiftCodableEntry,
      [swiftUrlSessionEntry.id]: swiftUrlSessionEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
