import { StackTrail } from '@skmtc/core/StackTrail'
import type { SkipPaths } from '@skmtc/core/Settings'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import scalaCirceEntry from '@skmtc/gen-scala-circe'
import scalaSttpEntry from '../mod.ts'

/**
 * Runs both generators over a document through the real pipeline, as a
 * project that installs the SDK generator and its model generator does.
 * The SDK generator leaves out the operations of `skip`.
 */
export const generate = (document: unknown, skip: SkipPaths = {}) => {
  return toArtifacts({
    traceId: 'scala-sttp-test',
    spanId: 'scala-sttp-test',
    // The document is a plain literal; its type is only asserted here.
    document: { type: 'oas', value: document as never },
    // The folder of the Scala package, which gives the package its name.
    settings: { basePath: './api', skip: [{ [scalaSttpEntry.id]: skip }] },
    stackTrail: new StackTrail(['scala-sttp', 'test']),
    // The cast bridges the config map's caller-chosen EnrichmentType
    // generic — test-only.
    toGeneratorConfigMap: (() => ({
      [scalaCirceEntry.id]: scalaCirceEntry,
      [scalaSttpEntry.id]: scalaSttpEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
