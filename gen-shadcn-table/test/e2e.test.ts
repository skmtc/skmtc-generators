/**
 * A full Parse → Generate → Render run over a shared fixture. Artifact keys and
 * import text are where a host-specific path separator shows (an OS-aware
 * `join` spelled `@/types/x.ts` as `@\types\x.ts` on Windows), so they are
 * pinned here and run on both the Linux and the Windows runner.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { assertNoResultErrors, listDocument, operationDocument, runE2eFixture } from '@skmtc/test-support'
import type { OpenAPIV3 } from 'openapi-types'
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

/** `GET <path>`, which answers with a list of items with a string `id`. */
const toListOperation = (parameters: OpenAPIV3.ParameterObject[] = []): OpenAPIV3.PathItemObject => ({
  get: {
    parameters,
    responses: {
      '200': {
        description: 'Every item',
        content: {
          'application/json': {
            schema: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' } } } }
          }
        }
      }
    }
  }
})

const runPaths = (paths: OpenAPIV3.PathsObject) =>
  runE2eFixture({
    peers,
    id: '@skmtc/gen-shadcn-table',
    entry: ShadcnTableEntry,
    document: { openapi: '3.0.0', info: { title: 'Fixture API', version: '1.0.0' }, paths }
  })

Deno.test('e2e - the hook and the table get the required parameters, and not the optional one', () => {
  const { artifacts: tableArtifacts, manifest } = runPaths({
    '/a/{x}/b': toListOperation([
      { name: 'x', in: 'path', required: true, schema: { type: 'string' } },
      { name: 'storeId', in: 'query', required: true, schema: { type: 'string' } },
      { name: 'X-Tenant', in: 'header', required: true, schema: { type: 'string' } },
      { name: 'limit', in: 'query', schema: { type: 'integer' } }
    ])
  })

  assertNoResultErrors(manifest)

  const table = tableArtifacts['src/tables/AXBTable.generated.tsx']

  assertStringIncludes(table, `useGetApiAXB({x: props.x, storeId: props.storeId, 'X-Tenant': props['X-Tenant']})`)
  assertStringIncludes(table, `export type AXBTableParams = {x: string, storeId: string, 'X-Tenant': string};`)
  assertStringIncludes(table, '(props: AXBTableParams) =>')
  assertEquals(table.includes('limit'), false)
})

Deno.test('e2e - the hook gets {} for optional parameters only, and nothing for no parameter', () => {
  const { artifacts: tableArtifacts, manifest } = runPaths({
    '/optional': toListOperation([{ name: 'limit', in: 'query', schema: { type: 'integer' } }]),
    '/none': toListOperation()
  })

  assertNoResultErrors(manifest)

  const optional = tableArtifacts['src/tables/OptionalTable.generated.tsx']
  const none = tableArtifacts['src/tables/NoneTable.generated.tsx']

  assertStringIncludes(optional, 'useGetApiOptional({})')
  assertStringIncludes(optional, '= () =>')
  assertStringIncludes(none, 'useGetApiNone()')
  assertStringIncludes(none, '= () =>')
})

Deno.test('two tables that get one name: the second table reads its own columns', () => {
  const toOperation = (name: string): OpenAPIV3.PathItemObject => ({
    get: {
      parameters: [{ name, in: 'path', required: true, schema: { type: 'string' } }],
      responses: {
        '200': {
          description: 'ok',
          content: {
            'application/json': {
              schema: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' } } } }
            }
          }
        }
      }
    }
  })

  const { artifacts: tableArtifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-shadcn-table',
    entry: ShadcnTableEntry,
    document: {
      openapi: '3.0.3',
      info: { title: 'One name', version: '1.0.0' },
      paths: { '/a/{x}/b': toOperation('x'), '/a/x/{b}': toOperation('b') }
    }
  })

  assertNoResultErrors(manifest)

  const output = tableArtifacts['src/tables/AXBTable.generated.tsx']

  assertStringIncludes(output, 'const columns2 = [')
  assertEquals(output.split('columns={columns}').length, 2)
  assertEquals(output.split('columns={columns2}').length, 2)
})
