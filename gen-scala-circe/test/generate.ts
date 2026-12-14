import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import scalaCirceEntry from '../mod.ts'
import { fixture } from '@skmtc/test-support/documents/fixtures.scala-circe'

/** Runs the generator over a document through the real pipeline. */
export const generate = (document: unknown = fixture) => {
  return toArtifacts({
    traceId: 'scala-circe-test',
    spanId: 'scala-circe-test',
    // The fixture is a plain literal; the OpenAPI document type is only
    // asserted here, in test code.
    document: { type: 'oas', value: document as never },
    // The folder of the Scala package, which gives the package its name.
    settings: { basePath: './orders' },
    stackTrail: new StackTrail(['scala-circe', 'test']),
    // The same shape the CLI's generated server uses. The cast bridges
    // the config map's caller-chosen EnrichmentType generic — test-only.
    toGeneratorConfigMap: (() => ({
      [scalaCirceEntry.id]: scalaCirceEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
