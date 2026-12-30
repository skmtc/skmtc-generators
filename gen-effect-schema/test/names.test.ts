/** What the README says about two models that get one name. */
import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import { assertEquals, assertStringIncludes } from '@std/assert'
import typescriptEntry from '@skmtc/gen-typescript'
import effectSchemaEntry from '../mod.ts'

Deno.test('deduplicate none: the second of two models with one name fails the run', () => {
  const { artifacts, manifest } = toArtifacts({
    traceId: 'gen-effect-schema-names',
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
      [effectSchemaEntry.id]: effectSchemaEntry,
      [typescriptEntry.id]: typescriptEntry,
    }),
  })

  assertEquals(artifacts, {})
  assertStringIncludes(
    manifest.parseIssues.find(({ type }) => type === 'RUN_FAILED')?.message ?? '',
    "Registered definition mismatch: 'Pet' in file '@/schema-effect/pet.generated.ts'",
  )
})
