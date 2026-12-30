/**
 * The ground-truth gate: generate the handlers and compile them against MSW.
 * A pinned string is just as happy to pin a handler that cannot type-check.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write/run/net, which
 * the default test task does not grant.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { cakeShopMainDocument, checkGenerated, parameterNamesDocument, runE2eFixture } from '@skmtc/test-support'
import type { OpenAPIV3 } from 'openapi-types'
import { peers } from './helpers/peers.ts'
import { MswEntry } from '../src/mod.ts'

const IMPORTS = { msw: 'npm:msw@3.0.13' }

const HANDLERS = 'src/mocks/handlers.generated.ts'

type FixtureDocument = Parameters<typeof runE2eFixture>[0]['document']
type Skip = Parameters<typeof runE2eFixture>[0]['skip']

/** One `GET` with an integer path parameter. MSW gives each path parameter as text. */
const integerPathDocument: OpenAPIV3.Document = {
  openapi: '3.0.0',
  info: { title: 'Fixture API', version: '1.0.0' },
  paths: {
    '/pets/{petId}': {
      get: {
        parameters: [{ name: 'petId', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          '200': {
            description: 'The pet',
            content: { 'application/json': { schema: { type: 'string' }, example: 'Rex' } }
          }
        }
      }
    }
  }
}

const run = (document: FixtureDocument, skip?: Skip) =>
  runE2eFixture({ peers, id: '@skmtc/gen-msw', entry: MswEntry, document, skip }).artifacts

// The handlers read the environment of MSW when they load: compile only.
const check = (artifacts: Record<string, string>, imports: Record<string, string> = IMPORTS) =>
  checkGenerated({ artifacts, imports, load: false })

const ignore = Deno.env.get('TYPECHECK') !== '1'

Deno.test({
  name: 'typecheck - the Cake Shop handlers compile against MSW',
  ignore,
  fn: async () => {
    // The example data of `Cake` has only some of its required properties,
    // so the five handlers that answer with a `Cake` do not compile (#262).
    const artifacts = run(cakeShopMainDocument, {
      '/cakes': { get: [], post: [] },
      '/cakes/{cakeId}': { get: [], put: [], patch: [] }
    })

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 17)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - parameters with names that are not variables compile',
  ignore,
  fn: async () => {
    const artifacts = run(parameterNamesDocument)

    assertEquals(Object.keys(artifacts).length, 3)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - an integer path parameter is text, as MSW gives it',
  ignore,
  fn: async () => {
    const artifacts = run(integerPathDocument)

    // The handlers and the type of the response.
    assertEquals(Object.keys(artifacts).length, 2)
    assertEquals(await check(artifacts), [])
  }
})

Deno.test({
  name: 'typecheck - a call of a member that MSW does not have fails the check',
  ignore,
  fn: async () => {
    const artifacts = run(integerPathDocument)

    const failures = await check({
      ...artifacts,
      [HANDLERS]: artifacts[HANDLERS].replace('HttpResponse.json(', 'HttpResponse.jsonn(')
    })

    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0], `'jsonn'`)
  }
})

Deno.test({
  name: 'typecheck - with MSW left out of the import map, the check fails and names it',
  ignore,
  fn: async () => {
    const failures = await check(run(integerPathDocument), {})

    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0], `"msw"`)
  }
})
