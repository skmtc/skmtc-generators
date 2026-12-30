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

type RunArgs = Pick<Parameters<typeof runE2eFixture>[0], 'document' | 'skip'>

const run = ({ document, skip }: RunArgs) =>
  runE2eFixture({ peers, id: '@skmtc/gen-shadcn-select', entry: ShadcnSelectApiEntry, document, skip }).artifacts

// Compile only: `react` maps to `npm:@types/react`, which has types and no
// code to load, and TanStack Query reads `NODE_ENV` when it loads.
const check = (artifacts: Record<string, string>) =>
  checkGenerated({
    artifacts: { ...artifacts, ...shadcnUi, 'src/lib/supabase.ts': supabaseClient },
    imports: IMPORTS,
    compilerOptions: shadcnCompilerOptions,
    load: false
  })

/** `GET /a/{<name>}/b`, which answers with a list of items with a string `id`. */
const toPathDocument = (name: string): FixtureDocument => ({
  openapi: '3.0.0',
  info: { title: 'Fixture API', version: '1.0.0' },
  paths: {
    [`/a/{${name}}/b`]: {
      get: {
        parameters: [{ name, in: 'path', required: true, schema: { type: 'string' } }],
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

const INPUT = 'src/inputs/AXBSelect.generated.tsx'

const ignore = Deno.env.get('TYPECHECK') !== '1'

Deno.test({
  name: 'typecheck - the Cake Shop selects compile against React, React Hook Form and TanStack Query',
  ignore,
  fn: async () => {
    // Left out: `GET /categories` and `GET /orders/{orderId}`. Their items
    // have no `id`, which the select reads (#310).
    const artifacts = run({
      document: cakeShopMainDocument,
      skip: { '/categories': { get: [] }, '/orders/{orderId}': { get: [] } }
    })

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 11)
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
