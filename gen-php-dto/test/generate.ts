import type { ClientSettings } from '@skmtc/core/Settings'
import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import phpDtoEntry from '../mod.ts'
import { fixture } from '@skmtc/test-support/documents/fixtures.php-dto'

/** The settings of a project that loads its classes by PSR-4. */
export const settings: ClientSettings = {
  basePath: './src',
  // PSR-4 finds the class `Order` in `Order.php`.
  generatedSuffix: '',
  packages: [{ rootPath: 'Model', moduleName: 'Acme\\Shop\\Model' }],
}

/** Runs the generator over a document through the real pipeline. */
export const generate = (
  document: unknown = fixture,
  clientSettings: ClientSettings = settings,
) => {
  return toArtifacts({
    traceId: 'php-dto-test',
    spanId: 'php-dto-test',
    // The fixture is a plain literal; the OpenAPI document type is only
    // asserted here, in test code.
    document: { type: 'oas', value: document as never },
    settings: clientSettings,
    stackTrail: new StackTrail(['php-dto', 'test']),
    // The same shape the CLI's generated server uses. The cast bridges
    // the config map's caller-chosen EnrichmentType generic — test-only.
    toGeneratorConfigMap: (() => ({
      [phpDtoEntry.id]: phpDtoEntry,
    })) as Parameters<typeof toArtifacts>[0]['toGeneratorConfigMap'],
    startAt: Date.now(),
    silent: true,
  })
}
