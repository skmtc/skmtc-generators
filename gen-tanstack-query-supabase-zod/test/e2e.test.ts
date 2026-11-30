/**
 * A full Parse → Generate → Render run over a shared fixture. Artifact keys and
 * import text are where a host-specific path separator shows (an OS-aware
 * `join` spelled `@/types/x.ts` as `@\types\x.ts` on Windows), so they are
 * pinned here and run on both the Linux and the Windows runner.
 */
import { assert, assertEquals, assertStringIncludes } from '@std/assert'
import { assertNoResultErrors, headerDocument, listDocument, operationDocument, runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { tanstackQueryEntry } from '../src/mod.ts'
import { MutationEndpoint } from '../src/MutationEndpoint.ts'
import { TanstackQuery } from '../src/TanstackQuery.ts'

const { artifacts } = runE2eFixture({
  peers,
  id: '@skmtc/gen-tanstack-query-supabase-zod',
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
    id: '@skmtc/gen-tanstack-query-supabase-zod',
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

// #121: only a list of objects is paginated. A list of strings, or an object
// with an array of strings, gets a plain query.
Deno.test('e2e - an operation whose list items are not objects renders a plain query', () => {
  const { artifacts: listArtifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-tanstack-query-supabase-zod',
    entry: tanstackQueryEntry,
    document: listDocument
  })

  assertNoResultErrors(manifest)
  assertEquals(
    Object.entries(listArtifacts)
      .filter(([path]) => path.startsWith('src/services/'))
      .map(([path, content]) => [path, content.includes('keepPreviousData')])
      .sort(),
    [
      ['src/services/useGetApiTags.generated.ts', false],
      ['src/services/useGetApiUsers.generated.ts', true],
      ['src/services/useGetApiUsersId.generated.ts', false]
    ]
  )
})
