/**
 * Refs that do not point at a component (skmtc/skmtc#387). Models are named
 * from `ref.refName` by default, so two targets can share a name. Core then
 * gives the second a counter (`settings.generate.deduplicate`), and a `name`
 * enrichment names one of them.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import { runE2eFixture, toDocumentObject } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { zodEntry } from '../src/mod.ts'
import typescriptEntry from '@skmtc/gen-typescript'

const text = { type: 'string' }

const toSchemasDocument = (schemas: Record<string, unknown>) =>
  toDocumentObject({ openapi: '3.1.0', info: { title: 'Refs', version: '1' }, paths: {}, components: { schemas } }, 'refs')

Deno.test('a ref into $defs generates a model named from refName', () => {
  const { artifacts } = runE2eFixture({
    peers,
    id: '@skmtc/gen-zod',
    entry: zodEntry,
    document: toSchemasDocument({
      Shared: { type: 'object', $defs: { schema0: { type: 'object', properties: { id: text } } } },
      Input: { type: 'object', properties: { value: { $ref: '#/components/schemas/Shared/$defs/schema0' } } }
    })
  })

  assertEquals('src/types/schema0.generated.ts' in artifacts, true)
  assertStringIncludes(artifacts['src/types/input.generated.ts'], `from '@/types/schema0.generated.ts'`)
})

const toOwner = (own: string) => ({
  type: 'object',
  properties: { disk: { type: 'object', properties: { [own]: text } } }
})

const disks = toSchemasDocument({
  A: toOwner('a'),
  B: toOwner('b'),
  Disks: {
    type: 'object',
    properties: {
      first: { $ref: '#/components/schemas/A/properties/disk' },
      second: { $ref: '#/components/schemas/B/properties/disk' }
    }
  }
})

const run = (
  document: ReturnType<typeof toSchemasDocument>,
  enrichments?: Record<string, unknown>,
  generate?: { deduplicate: 'increment' | 'none' }
) =>
  toArtifacts({
    traceId: 'gen-zod-ref-path',
    spanId: 'run',
    startAt: Date.now(),
    document: { type: 'oas', value: document },
    settings: {
      basePath: './src',
      skip: ['@skmtc/gen-typescript'],
      generate,
      enrichments: { '@skmtc/gen-zod': enrichments ?? {} }
    },
    stackTrail: new StackTrail([]),
    silent: true,
    // @ts-expect-error - the map is generic over the enrichment type; one entry is not
    toGeneratorConfigMap: () => ({ '@skmtc/gen-zod': zodEntry, '@skmtc/gen-typescript': typescriptEntry })
  })

const toWarnings = (manifest: ReturnType<typeof run>['manifest']) =>
  manifest.parseIssues.filter(issue => issue.type === 'DUPLICATE_NAME')

Deno.test('two deep targets that share a refName each get a model: the second has a counter and a warning', () => {
  const { artifacts, manifest } = run(disks)

  assertStringIncludes(artifacts['src/types/disk.generated.ts'], 'export const disk = z.object({a:')
  assertStringIncludes(artifacts['src/types/disk.generated.ts'], 'export const disk2 = z.object({b:')
  // Each property refers to the model of its own target.
  assertStringIncludes(artifacts['src/types/disks.generated.ts'], 'first: disk.optional()')
  assertStringIncludes(artifacts['src/types/disks.generated.ts'], 'second: disk2.optional()')
  assertEquals(toWarnings(manifest).length, 1)
})

Deno.test('with deduplicate: none, two deep targets that share a refName fail the run', () => {
  const { artifacts, manifest } = run(disks, undefined, { deduplicate: 'none' })

  assertEquals(artifacts, {})
  assertStringIncludes(JSON.stringify(manifest.parseIssues), 'Registered definition mismatch')
})

Deno.test('a name enrichment on one of them, keyed by its pointer, keeps them apart', () => {
  const { artifacts } = run(disks, { '#/components/schemas/B/properties/disk': { main: { name: 'webServiceDisk' } } })

  assertStringIncludes(artifacts['src/types/disk.generated.ts'], 'export const disk')
  assertStringIncludes(artifacts['src/types/webServiceDisk.generated.ts'], 'export const webServiceDisk')
  assertStringIncludes(artifacts['src/types/disks.generated.ts'], `from '@/types/webServiceDisk.generated.ts'`)
})

Deno.test('the name setting can be left out, with its subject or in it', () => {
  const toFiles = (enrichments?: Record<string, unknown>) =>
    Object.keys(run(toSchemasDocument({ Pet: toOwner('a').properties.disk }), enrichments).artifacts)

  assertEquals(toFiles(), ['src/types/pet.generated.ts'])
  assertEquals(toFiles({ Pet: { main: {} } }), ['src/types/pet.generated.ts'])
  assertEquals(toFiles({ Pet: { main: { name: 'animal' } } }), ['src/types/animal.generated.ts'])
})

Deno.test('a name enrichment keeps apart two components whose names differ only in case', () => {
  const document = toSchemasDocument({ pet: toOwner('a'), Pet: toOwner('b') })

  // With no enrichment, both are in one file, and the second has a counter.
  // The object of each `disk` is a model of its own, and the second of
  // those has a counter too.
  assertEquals(Object.keys(run(document).artifacts).sort(), [
    'src/types/pet.generated.ts',
    'src/types/petPropertiesDisk.generated.ts',
    'src/types/petPropertiesDisk2.generated.ts'
  ])
  assertStringIncludes(run(document).artifacts['src/types/pet.generated.ts'], 'export const pet2 =')
  assertEquals(Object.keys(run(document, { Pet: { main: { name: 'upperPet' } } }).artifacts).sort(), [
    'src/types/pet.generated.ts',
    'src/types/petPropertiesDisk.generated.ts',
    'src/types/petPropertiesDisk2.generated.ts',
    'src/types/upperPet.generated.ts'
  ])
})

Deno.test('a name enrichment that is not an identifier fails the run and says so', () => {
  const { artifacts, manifest } = run(disks, { Disks: { main: { name: 'not-valid' } } })

  assertEquals(artifacts, {})
  assertStringIncludes(JSON.stringify(manifest.parseIssues), `name 'not-valid' is not a valid identifier`)
})

Deno.test('a recursive model takes a name under gen-zod, and its type one under gen-typescript', () => {
  const toRecursive = (name: string) => ({
    type: 'object',
    properties: { node: { type: 'array', items: { $ref: `#/components/schemas/${name}/properties/node` } } }
  })
  const document = toSchemasDocument({
    A: toRecursive('A'),
    B: toRecursive('B'),
    V: {
      type: 'object',
      properties: {
        a: { $ref: '#/components/schemas/A/properties/node' },
        b: { $ref: '#/components/schemas/B/properties/node' }
      }
    }
  })
  const pointer = '#/components/schemas/B/properties/node'

  const { artifacts, manifest } = toArtifacts({
    traceId: 'gen-zod-recursive-name',
    spanId: 'run',
    startAt: Date.now(),
    document: { type: 'oas', value: document },
    // gen-typescript is in the stack and not skipped. For a generator that
    // `settings.skip` names, the manifest has an info line that says its
    // enrichments were not applied, and this test holds that there are none.
    settings: {
      basePath: './src',
      enrichments: {
        '@skmtc/gen-zod': { [pointer]: { main: { name: 'bNode' } } },
        '@skmtc/gen-typescript': { [pointer]: { main: { name: 'BNode' } } }
      }
    },
    stackTrail: new StackTrail([]),
    silent: true,
    // @ts-expect-error - the map is generic over the enrichment type; one entry is not
    toGeneratorConfigMap: () => ({ '@skmtc/gen-zod': zodEntry, '@skmtc/gen-typescript': typescriptEntry })
  })

  assertEquals(manifest.enrichmentWarnings, [])
  assertStringIncludes(artifacts['src/types/bNode.generated.ts'], 'z.ZodType<BNode>')
})
