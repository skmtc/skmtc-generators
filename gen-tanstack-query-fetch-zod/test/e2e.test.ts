/**
 * A full Parse → Generate → Render run over a shared fixture. Artifact keys and
 * import text are where a host-specific path separator shows (an OS-aware
 * `join` spelled `@/types/x.ts` as `@\types\x.ts` on Windows), so they are
 * pinned here and run on both the Linux and the Windows runner.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { assertNoResultErrors, operationDocument, runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { tanstackQueryEntry } from '../src/mod.ts'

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
    'src/types/getApiUsersResponse.generated.ts',
    'src/types/newUser.generated.ts',
    'src/types/user.generated.ts'
  ])
})

Deno.test('e2e - generated imports name workspace paths with forward slashes', () => {
  assertStringIncludes(
    artifacts['src/services/useGetApiUsers.generated.ts'],
    `import {getApiUsersResponse} from '@/types/getApiUsersResponse.generated.ts'\n`
  )
})

Deno.test('e2e - a mutation with a renamed parameter and no response content gives void, with no schema for the response', () => {
  const post = operationDocument.paths['/users']?.post

  if (!post) {
    throw new Error('operationDocument has no POST /users')
  }

  const { artifacts: voidArtifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-tanstack-query-fetch-zod',
    entry: tanstackQueryEntry,
    document: {
      ...operationDocument,
      paths: {
        '/users': {
          post: {
            ...post,
            parameters: [{ name: 'X-Request-Id', in: 'header', required: true, schema: { type: 'string' } }],
            responses: { '204': { description: 'No content' } }
          }
        }
      }
    }
  })

  const hook = voidArtifacts['src/services/useCreateApiUsers.generated.ts']

  assertNoResultErrors(manifest)
  // The response has no schema, so the hook has no definition for it: the type is `void` in place.
  assertStringIncludes(hook, 'UseMutationOptions<void,Error,UseCreateApiUsersArgs,unknown>')
  assertEquals(hook.includes('useCreateApiUsersResponse'), false)
  assertStringIncludes(hook, "async ({'X-Request-Id': XRequestId, body}: UseCreateApiUsersArgs) =>")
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
