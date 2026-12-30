/**
 * The ground-truth gate: generate the client functions and compile them
 * against Effect. A pinned string is just as happy to pin a function that
 * cannot type-check.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write/run/net, which
 * the default test task does not grant.
 */
import { assertEquals, assertNotEquals, assertStringIncludes } from '@std/assert'
import { cakeShopMainDocument, checkGenerated, parameterNamesDocument, runE2eFixture } from '@skmtc/test-support'
import effectSchemaEntry from '@skmtc/gen-effect-schema'
import typescriptEntry from '@skmtc/gen-typescript'
import effectHttpEntry from '../mod.ts'

const IMPORTS = {
  effect: 'npm:effect@4.1.4',
  'effect/http': 'npm:effect@4.1.4/http'
}

type FixtureDocument = Parameters<typeof runE2eFixture>[0]['document']

const run = (document: FixtureDocument) =>
  runE2eFixture({
    peers: [effectSchemaEntry, typescriptEntry],
    id: '@skmtc/gen-effect-http',
    entry: effectHttpEntry,
    document
  }).artifacts

// Compile only: Effect reads the environment when it loads.
const check = (artifacts: Record<string, string>, imports: Record<string, string> = IMPORTS) =>
  checkGenerated({ artifacts, imports, load: false })

const ignore = Deno.env.get('TYPECHECK') !== '1'

Deno.test({
  name: 'typecheck - the Cake Shop client compiles against Effect',
  ignore,
  fn: async () => {
    const artifacts = run(cakeShopMainDocument)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 40)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - parameters with names that are not variables compile',
  ignore,
  fn: async () => {
    const artifacts = run(parameterNamesDocument)

    assertEquals(Object.keys(artifacts).length, 6)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a call of a member that Effect does not have fails the check',
  ignore,
  fn: async () => {
    const artifacts = run(parameterNamesDocument)
    const broken = Object.fromEntries(
      Object.entries(artifacts).map(([path, text]) => [
        path,
        text.replace('HttpClientRequest.setUrlParams', 'HttpClientRequest.setUrlParam_')
      ])
    )

    assertNotEquals(broken, artifacts)

    const failures = await check(broken)

    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0], `'setUrlParam_'`)
  }
})

Deno.test({
  name: 'typecheck - with Effect left out of the import map, the check fails and names it',
  ignore,
  fn: async () => {
    const failures = await check(run(parameterNamesDocument), { 'effect/http': IMPORTS['effect/http'] })

    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0], `"effect"`)
  }
})
