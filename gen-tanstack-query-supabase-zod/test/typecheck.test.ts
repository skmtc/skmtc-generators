/**
 * The ground-truth gate: generate the hooks, put the hand-written Supabase
 * client beside them, and compile the whole against zod, TanStack Query and
 * Supabase. A pinned string is just as happy to pin a hook that cannot
 * type-check.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write/run/net, which
 * the default test task does not grant.
 *
 * A parameter named `data` or `error` does not compile yet (#261), so no
 * document here has one.
 */
import { assertEquals, assertNotEquals, assertStringIncludes } from '@std/assert'
import {
  cakeShopMainDocument,
  checkGenerated,
  parameterNamesDocument,
  runE2eFixture,
  supabaseClient
} from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { tanstackQueryEntry } from '../src/mod.ts'

const IMPORTS = {
  zod: 'npm:zod@4.6.7',
  '@tanstack/react-query': 'npm:@tanstack/react-query@5.108.9',
  '@supabase/supabase-js': 'npm:@supabase/supabase-js@2.121.0',
  '@/lib/supabase': './src/lib/supabase.ts'
}

type FixtureDocument = Parameters<typeof runE2eFixture>[0]['document']

const run = (document: FixtureDocument) =>
  runE2eFixture({ peers, id: '@skmtc/gen-tanstack-query-supabase-zod', entry: tanstackQueryEntry, document })
    .artifacts

// Compile only: TanStack Query reads `NODE_ENV` when it loads, and the loader
// grants no env.
const check = (artifacts: Record<string, string>, imports: Record<string, string> = IMPORTS) =>
  checkGenerated({ artifacts: { ...artifacts, 'src/lib/supabase.ts': supabaseClient }, imports, load: false })

const ignore = Deno.env.get('TYPECHECK') !== '1'

Deno.test({
  name: 'typecheck - the Cake Shop hooks compile against zod, TanStack Query and Supabase',
  ignore,
  fn: async () => {
    const artifacts = run(cakeShopMainDocument)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 34)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - parameters with names that are not variables compile',
  ignore,
  fn: async () => {
    const artifacts = run(parameterNamesDocument)

    assertEquals(Object.keys(artifacts).length, 4)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a call of a member that TanStack Query does not have fails the check',
  ignore,
  fn: async () => {
    const artifacts = run(parameterNamesDocument)
    const broken = Object.fromEntries(
      Object.entries(artifacts).map(([path, text]) => [path, text.replace('queryKey:', 'queryKeyy:')])
    )

    assertNotEquals(broken, artifacts)

    const failures = await check(broken)

    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0], `'queryKeyy'`)
  }
})

Deno.test({
  name: 'typecheck - with Supabase left out of the import map, the check fails and names it',
  ignore,
  fn: async () => {
    const { '@supabase/supabase-js': _left, ...imports } = IMPORTS
    const failures = await check(run(parameterNamesDocument), imports)

    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0], `"@supabase/supabase-js"`)
  }
})
