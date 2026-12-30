/**
 * The ground-truth gate: generate the routes, put the hand-written services
 * and middleware beside them, and compile the whole against Hono, Supabase
 * and zod. A pinned string is just as happy to pin a route that cannot
 * type-check.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write/run/net, which
 * the default test task does not grant.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { cakeShopMainDocument, checkGenerated, parameterNamesDocument, runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import supabaseHonoEntry from '../mod.ts'
import {
  cakesServices,
  categoriesServices,
  customersServices,
  middleware,
  ordersServices,
  teamsServices
} from './handwritten.ts'

const IMPORTS = {
  hono: 'npm:hono@4.13.23',
  'hono/cors': 'npm:hono@4.13.23/cors',
  'hono/factory': 'npm:hono@4.13.23/factory',
  '@hono/sentry': 'npm:@hono/sentry@1.2.2',
  '@supabase/supabase-js': 'npm:@supabase/supabase-js@2.121.0',
  zod: 'npm:zod@4.6.7'
}

const TEAMS = 'src/teams/api.generated.ts'

type FixtureDocument = Parameters<typeof runE2eFixture>[0]['document']

const run = (document: FixtureDocument) =>
  runE2eFixture({ peers, id: '@skmtc/gen-supabase-hono', entry: supabaseHonoEntry, document }).artifacts

// Compile only: each route file reads `SENTRY_DSN_SUPABASE` when it loads,
// and the loader grants no env.
const check = (artifacts: Record<string, string>, imports: Record<string, string> = IMPORTS) =>
  checkGenerated({ artifacts: { ...artifacts, 'src/_shared/middleware.ts': middleware }, imports, load: false })

const ignore = Deno.env.get('TYPECHECK') !== '1'

Deno.test({
  name: 'typecheck - the Cake Shop routes compile against Hono, Supabase and zod',
  ignore,
  fn: async () => {
    const artifacts = run(cakeShopMainDocument)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 20)
    assertEquals(
      await check({
        ...artifacts,
        'src/cakes/services.ts': cakesServices,
        'src/categories/services.ts': categoriesServices,
        'src/customers/services.ts': customersServices,
        'src/orders/services.ts': ordersServices
      }),
      []
    )
  }
})

Deno.test({
  name: 'typecheck - parameters with names that are not variables compile',
  ignore,
  fn: async () => {
    const artifacts = run(parameterNamesDocument)

    assertEquals(Object.keys(artifacts), [TEAMS])
    assertEquals(await check({ ...artifacts, 'src/teams/services.ts': teamsServices }), [])
  }
})

Deno.test({
  name: 'typecheck - a call of a member that Hono does not have fails the check',
  ignore,
  fn: async () => {
    const artifacts = run(parameterNamesDocument)
    const broken = artifacts[TEAMS].replace('c.json(res)', 'c.jsonn(res)')

    assertEquals(broken === artifacts[TEAMS], false)

    const failures = await check({ [TEAMS]: broken, 'src/teams/services.ts': teamsServices })

    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0], `'jsonn'`)
  }
})

Deno.test({
  name: 'typecheck - with Hono left out of the import map, the check fails and names it',
  ignore,
  fn: async () => {
    const { hono: _left, ...imports } = IMPORTS
    const failures = await check({ ...run(parameterNamesDocument), 'src/teams/services.ts': teamsServices }, imports)

    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0], `"hono"`)
  }
})
