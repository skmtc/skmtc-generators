/**
 * End-to-end gate: a full Parse → Generate → Render run over a fixture schema
 * through the real pipeline, pinning the generated Markdown byte-for-byte.
 */
import { assertEquals } from '@std/assert'
import { StackTrail } from '@skmtc/core/StackTrail'
import type { SkipPaths } from '@skmtc/core/Settings'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import type { OpenAPIV3 } from 'openapi-types'
import { mdDocsEntry } from '../src/mod.ts'
import { mdTypesEntry } from '@skmtc/gen-md-types'

const documentObject: OpenAPIV3.Document = {
  openapi: '3.0.0',
  info: { title: 'Fixture API', version: '1.0.0' },
  paths: {
    '/pets/{id}': {
      get: {
        summary: 'Get pet by ID',
        description: 'Returns a single pet.',
        tags: ['pets'],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'The pet identifier',
            schema: { type: 'string' }
          }
        ],
        responses: {
          '200': {
            description: 'A pet',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { id: { type: 'integer' }, name: { type: 'string' } }
                }
              }
            }
          }
        }
      }
    }
  }
}

// The engine's default `generatedSuffix`: each document and each contents
// page is named `….generated.md`, and the contents pages and catalog link to
// those names. The
// kitchen-sink golden runs with `''`, as the skmtc-md-docs stack does.
const runFixture = (document: OpenAPIV3.Document = documentObject, skip: SkipPaths = {}) =>
  toArtifacts({
    traceId: 'gen-md-docs-e2e',
    spanId: 'fixture',
    startAt: Date.now(),
    document: { type: 'oas', value: document },
    settings: { basePath: './src', skip: [{ '@skmtc/gen-md-docs': skip }] },
    stackTrail: new StackTrail([]),
    silent: true,
    toGeneratorConfigMap: () => ({
      // @ts-expect-error - factory-emitted transform is monomorphic over Acc
      '@skmtc/gen-md-docs': mdDocsEntry,
      // @ts-expect-error - factory-emitted transform is monomorphic over Acc
      '@skmtc/gen-md-types': mdTypesEntry
    })
  })

Deno.test('e2e - generates one Markdown file per operation, no parse errors', () => {
  const { artifacts, manifest } = runFixture()

  assertEquals(Object.keys(artifacts), [
    'src/docs/pets/pets-id-GET.generated.md',
    'src/docs/index.generated.md',
    'src/docs/index.json',
    'src/docs/pets/index.generated.md'
  ])
  assertEquals(manifest.parseIssues.filter(issue => issue.level === 'error'), [])
})

Deno.test('e2e - accumulates the top index, a per-tag index and the JSON catalog', () => {
  const { artifacts } = runFixture()

  // Top index: version + a lightweight tag directory.
  assertEquals(
    artifacts['src/docs/index.generated.md'],
    [
      '# Fixture API',
      '> Version 1.0.0.',
      '## Operations',
      '> Reference for 1 operation, grouped by tag.',
      '- [pets](pets/index.generated.md) — 1 operation'
    ].join('\n\n')
  )

  // Per-tag index: the tag's operations, linked within the folder.
  assertEquals(
    artifacts['src/docs/pets/index.generated.md'],
    ['# pets', '- [Get pet by ID](pets-id-GET.generated.md) — `GET` `/pets/{id}`'].join('\n\n')
  )

  // Catalog: one structured record per operation.
  assertEquals(
    artifacts['src/docs/index.json'],
    JSON.stringify(
      {
        title: 'Fixture API',
        servers: [],
        operations: [
          {
            method: 'GET',
            path: '/pets/{id}',
            tags: ['pets'],
            summary: 'Get pet by ID',
            file: 'pets/pets-id-GET.generated.md'
          }
        ]
      },
      null,
      2
    )
  )
})

Deno.test('e2e - the operation document renders the composed Markdown', () => {
  const { artifacts } = runFixture()

  assertEquals(
    artifacts['src/docs/pets/pets-id-GET.generated.md'],
    [
      '---\ntype: operation\ntitle: "Get pet by ID"\nmethod: GET\npath: "/pets/{id}"\ntags:\n  - "pets"\n---',
      '# Get pet by ID',
      'Returns a single pet.',
      '`GET` `/pets/{id}`',
      '## Path parameters',
      '**id** `string` required — The pet identifier',
      '## Responses',
      '### `200` — A pet',
      '`object`\n- **id** `integer`\n- **name** `string`'
    ].join('\n\n')
  )
})

// A path in another case was another file to `toDocumentPath` and the same file
// to core, so the second document had no file of its own and the run stopped.
Deno.test('e2e - two paths that differ only in case get a document each', () => {
  const ping: OpenAPIV3.OperationObject = { tags: ['pets'], responses: { '200': { description: 'ok' } } }

  const { artifacts, manifest } = runFixture({
    openapi: '3.0.0',
    info: { title: 'Case', version: '1.0.0' },
    paths: { '/pets': { get: ping }, '/Pets': { get: ping } }
  })

  assertEquals(manifest.parseIssues.filter(({ type }) => type === 'RUN_FAILED'), [])
  assertEquals(Object.keys(artifacts).filter(path => path.startsWith('src/docs/pets/')).sort(), [
    'src/docs/pets/Pets-GET-2.generated.md',
    'src/docs/pets/index.generated.md',
    'src/docs/pets/pets-GET.generated.md'
  ])
})

/** The names of the documents of `GET` of each path, with the operation of the first one left out. */
const toPetsFiles = (first: string, second: string): string[] => {
  const ping: OpenAPIV3.OperationObject = { tags: ['pets'], responses: { '200': { description: 'ok' } } }

  const { artifacts } = runFixture(
    {
      openapi: '3.0.0',
      info: { title: 'Left out', version: '1.0.0' },
      paths: { [first]: { get: ping }, [second]: { get: ping } }
    },
    { [first]: { get: [] } }
  )

  return Object.keys(artifacts).filter(path => path.includes('GET'))
}

Deno.test('e2e - a path in another case that the run leaves out takes no name', () => {
  assertEquals(toPetsFiles('/Pets', '/pets'), ['src/docs/pets/pets-GET.generated.md'])
})

// The name depends on the document, so a skip does not rename another file.
Deno.test('e2e - a path of the same name that the run leaves out keeps its name', () => {
  assertEquals(toPetsFiles('/pets', '/pets/'), ['src/docs/pets/pets-GET-2.generated.md'])
})

Deno.test('e2e - a number for a path in another case is never the number of another path', () => {
  const ping: OpenAPIV3.OperationObject = { tags: ['pets'], responses: { '200': { description: 'ok' } } }

  const { artifacts, manifest } = runFixture({
    openapi: '3.0.0',
    info: { title: 'Three paths', version: '1.0.0' },
    paths: { '/pets': { get: ping }, '/Pets': { get: ping }, '/pets/': { get: ping } }
  })

  assertEquals(manifest.parseIssues.filter(({ type }) => type === 'RUN_FAILED'), [])
  assertEquals(Object.keys(artifacts).filter(path => path.includes('GET')).sort(), [
    'src/docs/pets/Pets-GET-2.generated.md',
    'src/docs/pets/pets-GET-3.generated.md',
    'src/docs/pets/pets-GET.generated.md'
  ])
})
