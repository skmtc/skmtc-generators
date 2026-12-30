/** What the README says about two models that get one name. */
import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import { assertEquals, assertStringIncludes } from '@std/assert'
import typescriptEntry from '@skmtc/gen-typescript'
import valibotEntry from '../mod.ts'

Deno.test('deduplicate none: the second of two models with one name fails the run', () => {
  const { artifacts, manifest } = toArtifacts({
    traceId: 'gen-valibot-names',
    spanId: 'fixture',
    startAt: Date.now(),
    document: {
      type: 'oas',
      value: {
        openapi: '3.0.3',
        info: { title: 'Names', version: '1.0.0' },
        paths: {},
        components: { schemas: { pet: { type: 'string' }, Pet: { type: 'integer' } } },
      },
    },
    settings: { basePath: './src', generate: { deduplicate: 'none' }, skip: [typescriptEntry.id] },
    stackTrail: new StackTrail([]),
    silent: true,
    // @ts-expect-error - the map is generic over the enrichment type; one entry is not
    toGeneratorConfigMap: () => ({
      [valibotEntry.id]: valibotEntry,
      [typescriptEntry.id]: typescriptEntry,
    }),
  })

  assertEquals(artifacts, {})
  assertStringIncludes(
    manifest.parseIssues.find(({ type }) => type === 'RUN_FAILED')?.message ?? '',
    "Registered definition mismatch: 'pet' in file '@/types/pet.generated.ts'",
  )
})

const toVariantRun = (pet: Record<string, unknown>) =>
  toArtifacts({
    traceId: 'gen-valibot-names',
    spanId: 'variants',
    startAt: Date.now(),
    document: {
      type: 'oas',
      value: {
        openapi: '3.0.3',
        info: { title: 'Names', version: '1.0.0' },
        paths: {},
        components: { schemas: { Pet: { type: 'object', properties: { name: { type: 'string' } } } } },
      },
    },
    settings: { basePath: './src', enrichments: { [valibotEntry.id]: { Pet: pet } } },
    stackTrail: new StackTrail([]),
    silent: true,
    // @ts-expect-error - the map is generic over the enrichment type; one entry is not
    toGeneratorConfigMap: () => ({
      [valibotEntry.id]: valibotEntry,
      [typescriptEntry.id]: typescriptEntry,
    }),
  })

Deno.test('a variant other than main is not supported: a model has one schema', () => {
  const main = toVariantRun({ main: {} })
  const { artifacts, manifest } = toVariantRun({ main: {}, short: { name: 'ShortPet' } })

  assertEquals(artifacts, main.artifacts)
  // The trap: `success` for a variant with no output.
  assertStringIncludes(JSON.stringify(manifest.results), '"main":"success","short":"notSupported"')
})
