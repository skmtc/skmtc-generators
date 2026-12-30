/**
 * A full Parse → Generate → Render run over a shared fixture. Artifact keys and
 * import text are where a host-specific path separator shows (an OS-aware
 * `join` spelled `@/types/x.ts` as `@\types\x.ts` on Windows), so they are
 * pinned here and run on both the Linux and the Windows runner.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { assertNoResultErrors, listDocument, operationDocument, runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { ShadcnTableEntry } from '../src/mod.ts'

const { artifacts } = runE2eFixture({
  peers,
  id: '@skmtc/gen-shadcn-table',
  entry: ShadcnTableEntry,
  document: operationDocument
})

Deno.test('e2e - artifact keys are forward-slash paths under basePath', () => {
  assertEquals(Object.keys(artifacts).sort(), [
    'src/services/useGetApiUsers.generated.ts',
    'src/tables/UsersTable.generated.tsx',
    'src/types/getApiUsersResponse.generated.ts',
    'src/types/user.generated.ts'
  ])
})

Deno.test('e2e - generated imports name workspace paths with forward slashes', () => {
  assertStringIncludes(
    artifacts['src/tables/UsersTable.generated.tsx'],
    `import {useGetApiUsers} from '@/services/useGetApiUsers.generated.ts'\n`
  )
})

// #121: a list of strings, or an object with an array of strings, failed the
// whole run with "Expected object type". Only a list of objects gets a table.
Deno.test('e2e - an operation whose list items are not objects is skipped', () => {
  const { artifacts: listArtifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-shadcn-table',
    entry: ShadcnTableEntry,
    document: listDocument
  })

  assertNoResultErrors(manifest)
  assertEquals(
    Object.keys(listArtifacts).filter(path => path.startsWith('src/tables/')),
    ['src/tables/UsersTable.generated.tsx']
  )
})

Deno.test('e2e - a table with columns declares its column helper once, before the columns', () => {
  const moduleSelect = { schemaPath: ['SuccessResponse', 'name'] }

  const { artifacts: tableArtifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-shadcn-table',
    entry: ShadcnTableEntry,
    document: operationDocument,
    enrichments: {
      '/users': {
        get: {
          main: {
            table: {
              description: 'All the users.',
              columns: [{ label: 'Name', moduleSelect }, { label: 'Again', moduleSelect }]
            }
          }
        }
      }
    }
  })

  assertNoResultErrors(manifest)

  const table = tableArtifacts['src/tables/UsersTable.generated.tsx']

  assertEquals(table.split('const columnHelper = createColumnHelper<User>();\n').length, 2)
  assertStringIncludes(table, `const columns = [columnHelper.accessor('name', {`)
  // The text above the table is not the JSDoc of the component.
  assertStringIncludes(table, '<p className="text-muted-foreground">All the users.</p>')
  assertEquals(table.includes('/**'), false)
})
