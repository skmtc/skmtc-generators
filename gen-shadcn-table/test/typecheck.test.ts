/**
 * The ground-truth gate: generate the tables, put typed stubs of the data
 * table components and the hand-written Supabase client beside them, and
 * compile the whole against React, TanStack Table, zod, TanStack Query and
 * Supabase. A pinned string is just as happy to pin a table that cannot
 * type-check.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write/run/net, which
 * the default test task does not grant.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import {
  cakeShopMainDocument,
  checkGenerated,
  runE2eFixture,
  shadcnCompilerOptions,
  shadcnImports,
  supabaseClient
} from '@skmtc/test-support'
import type { OpenAPIV3 } from 'openapi-types'
import { peers } from './helpers/peers.ts'
import { ShadcnTableEntry } from '../src/mod.ts'
import { dataTable } from './handwritten.ts'

const IMPORTS = {
  ...shadcnImports,
  '@tanstack/react-table': 'npm:@tanstack/react-table@8.21.3',
  '@/components/data-table/data-table-column-header': './src/components/data-table/data-table-column-header.tsx',
  zod: 'npm:zod@4.6.7',
  '@tanstack/react-query': 'npm:@tanstack/react-query@5.108.9',
  '@supabase/supabase-js': 'npm:@supabase/supabase-js@2.121.0',
  '@/lib/supabase': './src/lib/supabase.ts'
}

type RunArgs = Pick<Parameters<typeof runE2eFixture>[0], 'document' | 'enrichments'>

type FixtureDocument = RunArgs['document']

const run = ({ document, enrichments }: RunArgs) =>
  runE2eFixture({ peers, id: '@skmtc/gen-shadcn-table', entry: ShadcnTableEntry, document, enrichments }).artifacts

// Compile only: `react` maps to `npm:@types/react`, which has types and no
// code to load, and TanStack Query reads `NODE_ENV` when it loads.
const check = (artifacts: Record<string, string>) =>
  checkGenerated({
    artifacts: { ...artifacts, ...dataTable, 'src/lib/supabase.ts': supabaseClient },
    imports: IMPORTS,
    compilerOptions: shadcnCompilerOptions,
    load: false
  })

/** A table with one column, of the property `name` of the item. */
const toColumn = (name: string) => ({
  main: { table: { columns: [{ moduleSelect: { schemaPath: ['SuccessResponse', name] }, label: name }] } }
})

/** `GET <path>`, which answers with a list of items with a string `id`. */
const toListDocument = (path: string, parameters: OpenAPIV3.ParameterObject[]): FixtureDocument => ({
  openapi: '3.0.0',
  info: { title: 'Fixture API', version: '1.0.0' },
  paths: {
    [path]: {
      get: {
        parameters,
        responses: {
          '200': {
            description: 'Every item',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/Item' } }
              }
            }
          }
        }
      }
    }
  },
  components: {
    schemas: {
      Item: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] }
    }
  }
})

/** `GET /a/{<name>}/b`, which answers with a list of items with a string `id`. */
const toPathDocument = (name: string): FixtureDocument =>
  toListDocument(`/a/{${name}}/b`, [{ name, in: 'path', required: true, schema: { type: 'string' } }])

const runPath = (name: string) =>
  run({ document: toPathDocument(name), enrichments: { [`/a/{${name}}/b`]: { get: toColumn('id') } } })

/** `GET /a/{x}/b` with a required query parameter `storeId` and an optional one, `limit`. */
const queryDocument = toListDocument('/a/{x}/b', [
  { name: 'x', in: 'path', required: true, schema: { type: 'string' } },
  { name: 'storeId', in: 'query', required: true, schema: { type: 'string' } },
  { name: 'limit', in: 'query', schema: { type: 'integer' } }
])

/** `GET /items` with a required header whose name is not an identifier. */
const headerDocument = toListDocument('/items', [
  { name: 'X-Tenant', in: 'header', required: true, schema: { type: 'string' } }
])

const ignore = Deno.env.get('TYPECHECK') !== '1'

Deno.test({
  name: 'typecheck - the Cake Shop tables compile against React, TanStack Table and TanStack Query',
  ignore,
  fn: async () => {
    // Each table has a column: a table with no column does not compile (#264).
    const artifacts = run({
      document: cakeShopMainDocument,
      enrichments: {
        '/cakes': { get: toColumn('name') },
        '/categories': { get: toColumn('name') },
        '/orders/{orderId}': { get: toColumn('cakeId') }
      }
    })

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 26)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a table for an operation with a path parameter compiles',
  ignore,
  fn: async () => {
    const artifacts = runPath('x')

    assertEquals(Object.keys(artifacts).length, 4)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a table for a path parameter whose name is not an identifier compiles',
  ignore,
  fn: async () => {
    const artifacts = runPath('x-y')

    assertEquals(Object.keys(artifacts).length, 4)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a table for an operation with a required query parameter compiles',
  ignore,
  fn: async () => {
    const artifacts = run({ document: queryDocument, enrichments: { '/a/{x}/b': { get: toColumn('id') } } })

    assertEquals(Object.keys(artifacts).length, 4)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a table for an operation with a required header compiles',
  ignore,
  fn: async () => {
    const artifacts = run({ document: headerDocument, enrichments: { '/items': { get: toColumn('id') } } })

    assertEquals(Object.keys(artifacts).length, 4)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a column of a key that the row does not have fails the check',
  ignore,
  fn: async () => {
    const artifacts = runPath('x')

    assertEquals(Object.keys(artifacts).length, 4)

    const table = 'src/tables/AXBTable.generated.tsx'
    const broken = artifacts[table].replace(`accessor('id'`, `accessor('idd'`)

    assertEquals(broken === artifacts[table], false)

    const failures = await check({ ...artifacts, [table]: broken })

    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0], `'idd'`)
  }
})
