import type { ClientSettings } from '@skmtc/core/Settings'
import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import phpDtoEntry from '@skmtc/gen-php-dto'
import phpGuzzleEntry from '../mod.ts'

/** The settings of a project that loads its classes by PSR-4. */
export const settings: ClientSettings = {
  basePath: './src',
  // PSR-4 finds the class `Pet` in `Pet.php`.
  generatedSuffix: '',
  // The services are in the namespace of their folder, `Api`, which the
  // two hand-written files of `base-files/` name too.
  packages: [{ rootPath: 'Model', moduleName: 'Acme\\Shop\\Model' }],
}

/**
 * Runs both generators over a document through the real pipeline, as a
 * project that installs the SDK generator and its model generator does.
 */
export const generate = (
  document: unknown,
  clientSettings: ClientSettings = settings,
) => {
  return toArtifacts({
    traceId: 'php-guzzle-test',
    spanId: 'php-guzzle-test',
    // The document is a plain literal; its type is only asserted here.
    document: { type: 'oas', value: document as never },
    settings: clientSettings,
    stackTrail: new StackTrail(['php-guzzle', 'test']),
    // The cast bridges the config map's caller-chosen EnrichmentType
    // generic — test-only.
    toGeneratorConfigMap: (() => ({
      [phpDtoEntry.id]: phpDtoEntry,
      [phpGuzzleEntry.id]: phpGuzzleEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
