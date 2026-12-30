/**
 * The ground-truth gate: generate the routes, put the hand-written services
 * and middleware beside them, and compile the whole against Express and
 * valibot. A pinned string is just as happy to pin a route that cannot
 * type-check.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write/run/net, which
 * the default test task does not grant.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { cakeShopMainDocument, checkGenerated, parameterNamesDocument, runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import expressEntry from '../mod.ts'
import {
  cakesServices,
  categoriesServices,
  customersServices,
  middleware,
  ordersServices,
  teamsServices
} from './handwritten.ts'

/**
 * `npm:express` has no types of its own, and an import of it is then `any`
 * with no error. `@types/express` gives the types, for a compile only.
 */
const IMPORTS = {
  express: 'npm:@types/express@5.0.6',
  valibot: 'npm:valibot@1.5.0'
}

const TEAMS = 'src/teams/routes.generated.ts'

type FixtureDocument = Parameters<typeof runE2eFixture>[0]['document']

const run = (document: FixtureDocument) =>
  runE2eFixture({ peers, id: '@skmtc/gen-express', entry: expressEntry, document }).artifacts

// Compile only: `@types/express` has the types of Express and no code to load.
const check = (artifacts: Record<string, string>, imports: Record<string, string> = IMPORTS) =>
  checkGenerated({ artifacts, imports, load: false })

const ignore = Deno.env.get('TYPECHECK') !== '1'

Deno.test({
  name: 'typecheck - the Cake Shop routes compile against Express and valibot',
  ignore,
  fn: async () => {
    const artifacts = run(cakeShopMainDocument)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 20)
    assertEquals(
      await check({
        ...artifacts,
        'src/_shared/middleware.ts': middleware,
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
  name: 'typecheck - a call of a member that Express does not have fails the check',
  ignore,
  fn: async () => {
    const artifacts = run(parameterNamesDocument)
    const broken = artifacts[TEAMS].replace('res.json(result)', 'res.jsonn(result)')

    assertEquals(broken === artifacts[TEAMS], false)

    const failures = await check({ [TEAMS]: broken, 'src/teams/services.ts': teamsServices })

    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0], `'jsonn'`)
  }
})

Deno.test({
  name: 'typecheck - with Express left out of the import map, the check fails and names it',
  ignore,
  fn: async () => {
    const failures = await check(
      { ...run(parameterNamesDocument), 'src/teams/services.ts': teamsServices },
      { valibot: IMPORTS.valibot }
    )

    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0], `"express"`)
  }
})
