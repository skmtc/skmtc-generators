/**
 * The ground-truth gate: generate the hooks and compile them against zod and
 * TanStack Query. A pinned string is just as happy to pin a hook that cannot
 * type-check.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write/run/net, which
 * the default test task does not grant.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkGenerated, operationDocument, runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { tanstackQueryEntry } from '../src/mod.ts'

const IMPORTS = {
  zod: 'npm:zod@4.6.7',
  '@tanstack/react-query': 'npm:@tanstack/react-query@5.108.9'
}

/**
 * Parameters named like the variables that a request could declare. A hook
 * reads its parameters in the same function as its request, so a variable
 * with one of these names is read before it is declared (TS2448).
 */
type FixtureDocument = Parameters<typeof runE2eFixture>[0]['document']

const namesDocument: FixtureDocument = {
  ...operationDocument,
  paths: {
    '/search': {
      get: {
        parameters: [
          { name: 'query', in: 'query', schema: { type: 'string' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'res', in: 'query', schema: { type: 'string' } },
          { name: 'item', in: 'query', schema: { type: 'string' } }
        ],
        responses: {
          '200': {
            description: 'Found',
            content: { 'application/json': { schema: { type: 'array', items: { type: 'string' } } } }
          }
        }
      },
      post: {
        parameters: [{ name: 'res', in: 'header', schema: { type: 'string' } }],
        requestBody: {
          content: { 'application/json': { schema: { type: 'object', properties: { query: { type: 'string' } } } } }
        },
        responses: { '204': { description: 'Saved' } }
      }
    }
  }
}

const check = (document: FixtureDocument) => {
  const { artifacts } = runE2eFixture({
    peers,
    id: '@skmtc/gen-tanstack-query-fetch-zod',
    entry: tanstackQueryEntry,
    document
  })

  // Only the compile. Loading a hook runs TanStack Query, which reads
  // `NODE_ENV`, and the loader grants no env. The load finds an import cycle
  // of models, which the tests of gen-zod cover.
  const failures = checkGenerated({ artifacts, imports: IMPORTS }).then(found =>
    found.filter(failure => failure.startsWith('deno check failed'))
  )

  return { artifacts, failures }
}

Deno.test({
  name: 'typecheck - the Cake Shop hooks compile against zod and TanStack Query',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts, failures } = check(cakeShopMainDocument)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length > 0, true)
    assertEquals(await failures, [])
  }
})

Deno.test({
  name: 'typecheck - a parameter may have the name of a variable of the request',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts, failures } = check(namesDocument)

    assertEquals(
      Object.keys(artifacts).filter(path => path.includes('/services/')).sort(),
      ['src/services/useCreateApiSearch.generated.ts', 'src/services/useGetApiSearch.generated.ts']
    )
    assertEquals(await failures, [])
  }
})
