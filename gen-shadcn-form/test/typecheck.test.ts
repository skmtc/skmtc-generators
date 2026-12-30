/**
 * The ground-truth gate: generate the forms, put typed stubs of the shadcn
 * components and of the fields beside them, with the hand-written Supabase
 * client, and compile the whole against React, React Hook Form, its
 * resolvers and lenses, Lucide, zod, TanStack Query and Supabase. A pinned
 * string is just as happy to pin a form that cannot type-check.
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
import { ShadcnFormEntry } from '../src/mod.ts'
import { customInputs, fields } from './handwritten.ts'

const IMPORTS = {
  ...shadcnImports,
  '@hookform/resolvers/zod': 'npm:@hookform/resolvers@7.0.38/zod',
  'lucide-react': 'npm:lucide-react@1.96.0',
  '@/components/fields/string-field': './src/components/fields/string-field.tsx',
  '@/components/fields/checkbox-field': './src/components/fields/checkbox-field.tsx',
  '@/components/fields/integer-field': './src/components/fields/integer-field.tsx',
  '@/components/fields/number-field': './src/components/fields/number-field.tsx',
  '@/components/fields/select-field': './src/components/fields/select-field.tsx',
  '@/components/fields/list-input': './src/components/fields/list-input.tsx',
  zod: 'npm:zod@4.6.7',
  '@tanstack/react-query': 'npm:@tanstack/react-query@5.108.9',
  '@supabase/supabase-js': 'npm:@supabase/supabase-js@2.121.0',
  '@/lib/supabase': './src/lib/supabase.ts'
}

/** A field whose input is a component of the project, for a union property (#263). */
const toCustomField = (name: string, exportName: string, exportPath: string) => ({
  moduleSelect: { schemaPath: ['RequestBody', name], module: { exportName, exportPath } }
})

const decoration = toCustomField('decoration', 'DecorationInput', '@/components/inputs/decoration-input.tsx')

const delivery = toCustomField('delivery', 'DeliveryInput', '@/components/inputs/delivery-input.tsx')

const run = () =>
  runE2eFixture({
    peers,
    id: '@skmtc/gen-shadcn-form',
    entry: ShadcnFormEntry,
    document: cakeShopMainDocument,
    // A union property of a form has no field that compiles (#263): these
    // give `decoration` of `POST /cakes` and `PUT /cakes/{cakeId}`, and
    // `delivery` of `POST /orders`, an input of the project.
    enrichments: {
      '/cakes': { post: { main: { fields: [decoration] } } },
      '/cakes/{cakeId}': { put: { main: { fields: [decoration] } } },
      '/orders': { post: { main: { fields: [delivery] } } }
    }
  }).artifacts

// Compile only: `react` maps to `npm:@types/react`, which has types and no
// code to load, and TanStack Query reads `NODE_ENV` when it loads.
const check = (artifacts: Record<string, string>) =>
  checkGenerated({
    artifacts: { ...artifacts, ...shadcnUi, ...fields, ...customInputs, 'src/lib/supabase.ts': supabaseClient },
    imports: IMPORTS,
    compilerOptions: shadcnCompilerOptions,
    load: false
  })

const ORDERS = 'src/forms/CreateOrdersForm.generated.tsx'

const ignore = Deno.env.get('TYPECHECK') !== '1'

Deno.test({
  name: 'typecheck - the Cake Shop forms compile against React, React Hook Form and TanStack Query',
  ignore,
  fn: async () => {
    const artifacts = run()

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 29)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a lens of a key that the body does not have fails the check',
  ignore,
  fn: async () => {
    const artifacts = run()

    assertEquals(Object.keys(artifacts).length, 29)

    const broken = artifacts[ORDERS].replace('focus(`customerId`)', 'focus(`customerIdd`)')

    assertEquals(broken === artifacts[ORDERS], false)

    const failures = await check({ ...artifacts, [ORDERS]: broken })

    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0], '"customerIdd"')
  }
})
