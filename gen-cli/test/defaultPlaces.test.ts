/**
 * The enrichment defaults of a command whose default place is taken (spec
 * §4.1): a `group` and a `name` for an action whose word is also a group,
 * and a `name` for each command that shares its name with another in one
 * group. A command with a free place gets neither.
 */
import { assertEquals } from '@std/assert'
import type { OpenAPIV3 } from 'openapi-types'
import { defaults, run } from './run.ts'
import { assertNoResultErrors } from './support.ts'

const ok = { '200': { description: 'OK' } }

/** An operation with one path parameter for each name. */
const operation = (...names: string[]): OpenAPIV3.OperationObject => ({
  parameters: names.map((name) => ({ name, in: 'path', required: true, schema: { type: 'string' } })),
  responses: ok,
})

const toDocument = (paths: OpenAPIV3.PathsObject): OpenAPIV3.Document => ({
  openapi: '3.0.3',
  info: { title: 'Places fixture', version: '1' },
  paths,
})

/** The enrichment defaults as JSON carries them: settings with no value are gone. */
const toDefaults = (paths: OpenAPIV3.PathsObject): unknown =>
  JSON.parse(JSON.stringify(defaults({ document: toDocument(paths) }) ?? {}))

/** The command files of a run with the enrichment defaults in the config, as a host runs it. */
const toCommandFiles = (paths: OpenAPIV3.PathsObject): string[] => {
  const { artifacts, manifest } = run({ document: toDocument(paths) })

  assertNoResultErrors(manifest)

  return Object.keys(artifacts)
    .filter((path) =>
      path.startsWith('src/cli/') && !path.startsWith('src/cli/lib/') && !path.endsWith('/index.generated.ts')
    )
    .toSorted()
}

Deno.test('an action whose word is also a group is `create` in that group', () => {
  const paths = { '/customers/{id}/wallets': { get: operation('id'), post: operation('id') } }

  // By the action rule the POST is `customers wallets`, which is the group of the GET.
  assertEquals(toDefaults(paths), {
    '/customers/{id}/wallets': { post: { main: { group: 'customers.wallets', name: 'create' } } },
  })
  assertEquals(toCommandFiles(paths), [
    'src/cli/customers/wallets/create.generated.ts',
    'src/cli/customers/wallets/list.generated.ts',
  ])
})

Deno.test('the group of such an action is written as words, so a dot in a path segment starts no group', () => {
  const paths = { '/v1.0/items/{id}/parts': { get: operation('id'), post: operation('id') } }

  assertEquals(toDefaults(paths), {
    '/v1.0/items/{id}/parts': { post: { main: { group: 'v1-0.items.parts', name: 'create' } } },
  })
  assertEquals(toCommandFiles(paths), [
    'src/cli/v1-0/items/parts/create.generated.ts',
    'src/cli/v1-0/items/parts/list.generated.ts',
  ])
})

Deno.test('of two commands whose parameter has another name, the first in the document keeps the name', () => {
  const paths = { '/assets/{id}': { get: operation('id') }, '/assets/{code}': { get: operation('code') } }

  assertEquals(toDefaults(paths), { '/assets/{code}': { get: { main: { name: 'get-by-code' } } } })
  assertEquals(toCommandFiles(paths), ['src/cli/assets/get-by-code.generated.ts', 'src/cli/assets/get.generated.ts'])
})

Deno.test('a command with a last parameter gives the name to the one without', () => {
  // The trap: the keeper is the one with the fewest parameters, and not the first in the document.
  const paths = { '/links/{linkId}': { post: operation('linkId') }, '/links': { post: operation() } }

  assertEquals(toDefaults(paths), { '/links/{linkId}': { post: { main: { name: 'create-by-link-id' } } } })
  assertEquals(toCommandFiles(paths), [
    'src/cli/links/create-by-link-id.generated.ts',
    'src/cli/links/create.generated.ts',
  ])
})

Deno.test('a command with one more parameter in the middle of the path gets that parameter in its name', () => {
  const paths = {
    '/monitors/changes': { get: operation() },
    '/monitors/{monitor_id}/changes': { get: operation('monitor_id') },
  }

  assertEquals(toDefaults(paths), {
    '/monitors/{monitor_id}/changes': { get: { main: { name: 'list-by-monitor-id' } } },
  })
  assertEquals(toCommandFiles(paths), [
    'src/cli/monitors/changes/list-by-monitor-id.generated.ts',
    'src/cli/monitors/changes/list.generated.ts',
  ])
})

Deno.test('a command gets its last parameter that the keeper does not have', () => {
  const paths = {
    '/files/{assistant}': { get: operation('assistant') },
    '/files/{assistant}/{file_id}': { get: operation('assistant', 'file_id') },
    '/files/{region}/{assistant}': { get: operation('region', 'assistant') },
  }

  assertEquals(toDefaults(paths), {
    '/files/{assistant}/{file_id}': { get: { main: { name: 'get-by-file-id' } } },
    '/files/{region}/{assistant}': { get: { main: { name: 'get-by-region' } } },
  })
})

Deno.test('an action that is `create` in its group can then share that name, and gets its parameter', () => {
  const paths = {
    '/customers/wallets': { post: operation() },
    '/customers/{id}/wallets': { get: operation('id'), post: operation('id') },
  }

  assertEquals(toDefaults(paths), {
    '/customers/{id}/wallets': { post: { main: { group: 'customers.wallets', name: 'create-by-id' } } },
  })
  assertEquals(toCommandFiles(paths), [
    'src/cli/customers/wallets/create-by-id.generated.ts',
    'src/cli/customers/wallets/create.generated.ts',
    'src/cli/customers/wallets/list.generated.ts',
  ])
})

Deno.test('a command whose place is free gets no group and no name', () => {
  const paths = {
    '/databases': { get: operation(), post: operation() },
    '/databases/{database_id}': { get: operation('database_id'), delete: operation('database_id') },
    // An action whose word is no group stays an action.
    '/databases/{database_id}/query': { post: operation('database_id') },
  }

  assertEquals(toDefaults(paths), {})
  assertEquals(toCommandFiles(paths), [
    'src/cli/databases/create.generated.ts',
    'src/cli/databases/delete.generated.ts',
    'src/cli/databases/get.generated.ts',
    'src/cli/databases/list.generated.ts',
    'src/cli/databases/query.generated.ts',
  ])
})

Deno.test('two commands whose parameters are the same words keep one name, and the run stops', () => {
  const paths = {
    '/assets/{asset_id}': { get: operation('asset_id') },
    '/assets/{assetId}': { get: operation('assetId') },
  }

  assertEquals(toDefaults(paths), {})

  const { artifacts, logs } = run({ document: toDocument(paths) })

  assertEquals(artifacts, {})
  assertEquals(
    logs.some(({ error, message }) =>
      (error?.message ?? message).includes(`'get' is already a command or group here.`)
    ),
    true,
  )
})
