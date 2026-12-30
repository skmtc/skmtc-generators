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
import { ShadcnSelectApiEntry } from '../src/mod.ts'

const { artifacts } = runE2eFixture({
  peers,
  id: '@skmtc/gen-shadcn-select',
  entry: ShadcnSelectApiEntry,
  document: operationDocument
})

Deno.test('e2e - artifact keys are forward-slash paths under basePath', () => {
  assertEquals(Object.keys(artifacts).sort(), [
    'src/inputs/UsersSelect.generated.tsx',
    'src/services/useGetApiUsers.generated.ts',
    'src/types/getApiUsersResponse.generated.ts',
    'src/types/user.generated.ts'
  ])
})

Deno.test('e2e - generated imports name workspace paths with forward slashes', () => {
  assertStringIncludes(
    artifacts['src/inputs/UsersSelect.generated.tsx'],
    `import {useGetApiUsers} from '@/services/useGetApiUsers.generated.ts'\n`
  )
})

// #121: a list of strings, or an object with an array of strings, failed the
// whole run with "Expected object type". Only a list of objects gets a select.
Deno.test('e2e - an operation whose list items are not objects is skipped', () => {
  const { artifacts: listArtifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-shadcn-select',
    entry: ShadcnSelectApiEntry,
    document: listDocument
  })

  assertNoResultErrors(manifest)
  assertEquals(
    Object.keys(listArtifacts).filter(path => path.startsWith('src/inputs/')),
    ['src/inputs/UsersSelect.generated.tsx']
  )
})

/** `GET <path>`, which answers with a list of items of the schema that the arguments give. */
const toListOperation = (
  item: OpenAPIV3.SchemaObject,
  parameters: OpenAPIV3.ParameterObject[] = []
): OpenAPIV3.PathItemObject => ({
  get: {
    parameters,
    responses: {
      '200': {
        description: 'Every item',
        content: { 'application/json': { schema: { type: 'array', items: item } } }
      }
    }
  }
})

const runPaths = (paths: OpenAPIV3.PathsObject) =>
  runE2eFixture({
    peers,
    id: '@skmtc/gen-shadcn-select',
    entry: ShadcnSelectApiEntry,
    document: { openapi: '3.0.0', info: { title: 'Fixture API', version: '1.0.0' }, paths }
  })

const ITEM: OpenAPIV3.SchemaObject = { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] }

// #310: the value of an option is the `id` of the item, so a list whose items
// have no `id` that is a string or a number gets no select.
Deno.test('e2e - a list whose items have no id, or an id that is an object, gets no select', () => {
  const { artifacts: idArtifacts, manifest } = runPaths({
    '/plain': toListOperation({ type: 'object', properties: { name: { type: 'string' } } }),
    '/nested': toListOperation({ type: 'object', properties: { id: { type: 'object', properties: {} } } }),
    '/numbers': toListOperation({ type: 'object', properties: { id: { type: 'number' } } })
  })

  assertNoResultErrors(manifest)
  assertEquals(
    Object.keys(idArtifacts).filter(path => path.startsWith('src/inputs/')),
    ['src/inputs/NumbersSelect.generated.tsx']
  )
})

Deno.test('e2e - the hook, the select and its field get the required parameters, and not the optional one', () => {
  const { artifacts: paramArtifacts, manifest } = runPaths({
    '/a/{x}/b': toListOperation(ITEM, [
      { name: 'x', in: 'path', required: true, schema: { type: 'string' } },
      { name: 'storeId', in: 'query', required: true, schema: { type: 'string' } },
      { name: 'X-Tenant', in: 'header', required: true, schema: { type: 'string' } },
      { name: 'limit', in: 'query', schema: { type: 'integer' } }
    ])
  })

  assertNoResultErrors(manifest)

  const select = paramArtifacts['src/inputs/AXBSelect.generated.tsx']

  assertStringIncludes(select, `useGetApiAXB({x: props.x, storeId: props.storeId, 'X-Tenant': props['X-Tenant']})`)
  assertStringIncludes(select, `export type AXBSelectParams = {x: string, storeId: string, 'X-Tenant': string};`)
  assertStringIncludes(select, '} & AXBSelectParams;')
  assertEquals(select.includes('limit'), false)
})

Deno.test('e2e - the hook gets {} for optional parameters only, and nothing for no parameter', () => {
  const { artifacts: paramArtifacts, manifest } = runPaths({
    '/optional': toListOperation(ITEM, [{ name: 'limit', in: 'query', schema: { type: 'integer' } }]),
    '/none': toListOperation(ITEM)
  })

  assertNoResultErrors(manifest)

  const optional = paramArtifacts['src/inputs/OptionalSelect.generated.tsx']
  const none = paramArtifacts['src/inputs/NoneSelect.generated.tsx']

  assertStringIncludes(optional, 'useGetApiOptional({})')
  assertEquals(optional.includes('OptionalSelectParams'), false)
  assertStringIncludes(none, 'useGetApiNone()')
  assertEquals(none.includes('NoneSelectParams'), false)
})

const toSelect = (input: unknown): string => {
  const { artifacts } = runE2eFixture({
    peers,
    id: '@skmtc/gen-shadcn-select',
    entry: ShadcnSelectApiEntry,
    document: operationDocument,
    enrichments: { '/users': { get: { main: { input } } } }
  })

  return artifacts['src/inputs/UsersSelect.generated.tsx']
}

Deno.test('e2e - the input setting picks what an option shows, and the component that renders it', () => {
  const schemaPath = ['SuccessResponse', 'name']
  const module = { exportName: 'UserName', exportPath: '@/formatters/UserName.tsx' }

  assertStringIncludes(artifacts['src/inputs/UsersSelect.generated.tsx'], '{item.id}\n')
  assertStringIncludes(toSelect({ moduleSelect: { schemaPath } }), '{item.name}\n')

  const formatted = toSelect({ moduleSelect: { schemaPath, module } })

  assertStringIncludes(formatted, "import {UserName} from '@/formatters/UserName.tsx'")
  assertStringIncludes(formatted, '<UserName\n        value={item.name}\n      />')
})
