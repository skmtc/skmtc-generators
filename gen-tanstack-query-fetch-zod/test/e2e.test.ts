/**
 * A full Parse → Generate → Render run over a shared fixture. Artifact keys and
 * import text are where a host-specific path separator shows (an OS-aware
 * `join` spelled `@/types/x.ts` as `@\types\x.ts` on Windows), so they are
 * pinned here and run on both the Linux and the Windows runner.
 */
import { assert, assertEquals, assertStringIncludes } from '@std/assert'
import { assertNoResultErrors, headerDocument, operationDocument, runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { tanstackQueryEntry } from '../src/mod.ts'
import { MutationEndpoint } from '../src/MutationEndpoint.ts'
import { TanstackQuery } from '../src/TanstackQuery.ts'

const { artifacts } = runE2eFixture({
  peers,
  id: '@skmtc/gen-tanstack-query-fetch-zod',
  entry: tanstackQueryEntry,
  document: operationDocument
})

Deno.test('e2e - artifact keys are forward-slash paths under basePath', () => {
  assertEquals(Object.keys(artifacts).sort(), [
    'src/services/useCreateApiUsers.generated.ts',
    'src/services/useGetApiUsers.generated.ts',
    'src/types/newUser.generated.ts',
    'src/types/user.generated.ts'
  ])
})

Deno.test('e2e - generated imports name workspace paths with forward slashes', () => {
  assertStringIncludes(
    artifacts['src/services/useGetApiUsers.generated.ts'],
    `import {user} from '@/types/user.generated.ts'\n`
  )
})

// No `toString()` reads `headerParams`, so the test reads the field.
Deno.test('e2e - a header key that cannot name its own variable gets a rename pair', () => {
  const headerKeys: string[] = []

  const { manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-tanstack-query-fetch-zod',
    entry: {
      ...tanstackQueryEntry,
      transform: ({ context, operation }: Parameters<typeof tanstackQueryEntry.transform>[0]) => {
        const { client } = context.insertOperation({ projection: TanstackQuery, operation }).toValue()
        assert(client instanceof MutationEndpoint)
        headerKeys.push(String(client.mutationFn.headerParams))
      }
    },
    document: headerDocument
  })

  assertNoResultErrors(manifest)
  assertEquals(headerKeys, ["{'X-Request-Id': XRequestId, default: defaultValue, authorization}"])
})

// The trap: a tag written into quotes by hand ends the string at its own
// quote, and the generated query key does not parse.
Deno.test("e2e - an operation tag with a quote is escaped in the query key", () => {
  const { paths } = operationDocument
  const users = paths['/users']
  const get = users?.get

  if (!get) {
    throw new Error('operationDocument has no GET /users')
  }

  const tagged = runE2eFixture({
    peers,
    id: '@skmtc/gen-tanstack-query-fetch-zod',
    entry: tanstackQueryEntry,
    document: { ...operationDocument, paths: { ...paths, '/users': { ...users, get: { ...get, tags: ["Partner's users"] } } } }
  })

  assertStringIncludes(tagged.artifacts['src/services/useGetApiUsers.generated.ts'], "'Partner\\'s users'")
})
