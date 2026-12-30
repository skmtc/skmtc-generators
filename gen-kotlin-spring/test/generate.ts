import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import kotlinJacksonEntry from '@skmtc/gen-kotlin-jackson'
import springEntry from '../mod.ts'

type GenerateArgs = {
  document: unknown
  /** The package of the `<Tag>Api`, `ApiError` and `Default<Tag>Service` files. */
  springPackage: string
  /** The package of the models. It can be the package of the services. */
  modelsPackage: string
}

/**
 * Runs both generators over a document through the real pipeline, as a
 * project that installs the Spring generator and its model generator does,
 * with the `Default<Tag>Service` scaffolds on, so that they compile too.
 */
export const generate = ({ document, springPackage, modelsPackage }: GenerateArgs) => {
  return toArtifacts({
    traceId: 'kotlin-spring-test',
    spanId: 'kotlin-spring-test',
    // The document is a plain literal; its type is only asserted here.
    document: { type: 'oas', value: document as never },
    settings: {
      basePath: './server/src/main/kotlin',
      enrichments: {
        [springEntry.id]: {
          _generator: { basePackage: springPackage, emitServiceImplementations: true }
        },
        [kotlinJacksonEntry.id]: { _generator: { basePackage: modelsPackage } }
      }
    },
    stackTrail: new StackTrail(['kotlin-spring', 'test']),
    // The cast bridges the config map's caller-chosen EnrichmentType
    // generic — test-only.
    toGeneratorConfigMap: (() => ({
      [kotlinJacksonEntry.id]: kotlinJacksonEntry,
      [springEntry.id]: springEntry
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true
  })
}
