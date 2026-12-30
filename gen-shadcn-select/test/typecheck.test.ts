/**
 * The ground-truth gate: generate the selects, put typed stubs of the shadcn
 * components and the hand-written Supabase client beside them, and compile
 * the whole against React, React Hook Form, zod, TanStack Query and
 * Supabase. A pinned string is just as happy to pin a select that cannot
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
  shadcnUi,
  supabaseClient
} from '@skmtc/test-support'
import type { OpenAPIV3 } from 'openapi-types'
import { peers } from './helpers/peers.ts'
import { ShadcnSelectApiEntry } from '../src/mod.ts'

const IMPORTS = {
  ...shadcnImports,
  zod: 'npm:zod@4.6.7',
  '@tanstack/react-query': 'npm:@tanstack/react-query@5.108.9',
  '@supabase/supabase-js': 'npm:@supabase/supabase-js@2.121.0',
  '@/lib/supabase': './src/lib/supabase.ts'
}

type FixtureDocument = Parameters<typeof runE2eFixture>[0]['document']

type RunArgs = Pick<Parameters<typeof runE2eFixture>[0], 'document'>

const run = ({ document }: RunArgs) =>
  runE2eFixture({ peers, id: '@skmtc/gen-shadcn-select', entry: ShadcnSelectApiEntry, document }).artifacts

// Compile only: `react` maps to `npm:@types/react`, which has types and no
// code to load, and TanStack Query reads `NODE_ENV` when it loads.
const check = (artifacts: Record<string, string>) =>
  checkGenerated({
    artifacts: { ...artifacts, ...shadcnUi, 'src/lib/supabase.ts': supabaseClient },
    imports: IMPORTS,
    compilerOptions: shadcnCompilerOptions,
    load: false
  })

type ListDocumentArgs = {
  path: string
  parameters?: OpenAPIV3.ParameterObject[]
  /** The schema of the item. A string `id` when it is left out. */
  item?: OpenAPIV3.SchemaObject
}

/** `GET <path>`, which answers with a list of items. */
const toListDocument = ({
  path,
  parameters = [],
  item = { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] }
}: ListDocumentArgs): FixtureDocument => ({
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
  components: { schemas: { Item: item } }
})

/** `GET /items`, whose items have the `id` that the arguments give. */
const toIdDocument = (id: OpenAPIV3.SchemaObject, required: string[]): FixtureDocument =>
  toListDocument({ path: '/items', item: { type: 'object', properties: { id, name: { type: 'string' } }, required } })

/** `GET /a/{<name>}/b`, which answers with a list of items with a string `id`. */
const toPathDocument = (name: string): FixtureDocument =>
  toListDocument({
    path: `/a/{${name}}/b`,
    parameters: [{ name, in: 'path', required: true, schema: { type: 'string' } }]
  })

/** `GET /a/{x}/b` with a required query parameter `storeId` and an optional one, `limit`. */
const queryDocument = toListDocument({
  path: '/a/{x}/b',
  parameters: [
    { name: 'x', in: 'path', required: true, schema: { type: 'string' } },
    { name: 'storeId', in: 'query', required: true, schema: { type: 'string' } },
    { name: 'limit', in: 'query', schema: { type: 'integer' } }
  ]
})

/** `GET /items` with a required header whose name is not an identifier. */
const headerDocument = toListDocument({
  path: '/items',
  parameters: [{ name: 'X-Tenant', in: 'header', required: true, schema: { type: 'string' } }]
})

const INPUT = 'src/inputs/AXBSelect.generated.tsx'

const ignore = Deno.env.get('TYPECHECK') !== '1'

Deno.test({
  name: 'typecheck - the Cake Shop selects compile against React, React Hook Form and TanStack Query',
  ignore,
  fn: async () => {
    const artifacts = run({ document: cakeShopMainDocument })

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 11)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a select for an integer id compiles',
  ignore,
  fn: async () => {
    const artifacts = run({ document: toIdDocument({ type: 'integer' }, ['id', 'name']) })

    assertEquals(Object.keys(artifacts).length, 4)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a select for an optional id compiles',
  ignore,
  fn: async () => {
    const artifacts = run({ document: toIdDocument({ type: 'string' }, ['name']) })

    assertEquals(Object.keys(artifacts).length, 4)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a select for a nullable id compiles',
  ignore,
  fn: async () => {
    const artifacts = run({ document: toIdDocument({ type: 'string', nullable: true }, ['id', 'name']) })

    assertEquals(Object.keys(artifacts).length, 4)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a select for an operation with a required query parameter compiles',
  ignore,
  fn: async () => {
    const artifacts = run({ document: queryDocument })

    assertEquals(Object.keys(artifacts).length, 4)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a select for an operation with a required header compiles',
  ignore,
  fn: async () => {
    const artifacts = run({ document: headerDocument })

    assertEquals(Object.keys(artifacts).length, 4)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a select for an operation with a path parameter compiles',
  ignore,
  fn: async () => {
    const artifacts = run({ document: toPathDocument('x') })

    assertEquals(Object.keys(artifacts).length, 4)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a select for a path parameter whose name is not an identifier compiles',
  ignore,
  fn: async () => {
    const artifacts = run({ document: toPathDocument('x-y') })

    assertEquals(Object.keys(artifacts).length, 4)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a call of a member that React Hook Form Lenses does not have fails the check',
  ignore,
  fn: async () => {
    const artifacts = run({ document: toPathDocument('x') })

    assertEquals(Object.keys(artifacts).length, 4)

    const broken = artifacts[INPUT].replace('lens.interop()', 'lens.interopp()')

    assertEquals(broken === artifacts[INPUT], false)

    const failures = await check({ ...artifacts, [INPUT]: broken })

    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0], `'interopp'`)
  }
})
