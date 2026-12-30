/**
 * A full Parse → Generate → Render run over the fixture. These tests pin the
 * text of each part of a route. `typecheck.test.ts` is what shows that the
 * text compiles and serves.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { assertNoResultErrors, queryDocument, runE2eFixture } from '@skmtc/test-support'
import type { SkipPaths } from '@skmtc/core/Settings'
import type { OpenAPIV3 } from 'openapi-types'
import honoEntry from '../mod.ts'
import { edgeDocument, honoDocument } from '@skmtc/test-support/documents/fixture.hono'
import { peers } from './peers.ts'

const { artifacts, manifest } = runE2eFixture({
  peers,
  id: '@skmtc/gen-hono',
  entry: honoEntry,
  document: honoDocument,
})

const route = (name: string): string => artifacts[`src/routes/${name}.generated.ts`]

Deno.test('e2e - one file for each operation, the app, and each model once', () => {
  assertNoResultErrors(manifest)

  assertEquals(Object.keys(artifacts).toSorted(), [
    'src/routes/app.generated.ts',
    'src/routes/search/getApiSearchRoute.generated.ts',
    'src/routes/sessions/createApiSessionsRoute.generated.ts',
    'src/routes/users/createApiUsersRoute.generated.ts',
    'src/routes/users/deleteApiUsersIdRoute.generated.ts',
    'src/routes/users/getApiUsersIdAvatarRoute.generated.ts',
    'src/routes/users/getApiUsersIdRoute.generated.ts',
    'src/routes/users/getApiUsersMeRoute.generated.ts',
    'src/routes/users/getApiUsersRoute.generated.ts',
    'src/routes/users/updateApiUsersIdAvatarRoute.generated.ts',
    'src/types/getApiSearchModeParam.generated.ts',
    'src/types/getApiSearchQParamFromString.generated.ts',
    'src/types/getApiSearchResponse.generated.ts',
    'src/types/getApiUsersResponse.generated.ts',
    'src/types/newUser.generated.ts',
    'src/types/pageSizeFromString.generated.ts',
    'src/types/problem.generated.ts',
    'src/types/user.generated.ts',
  ])
})

// The trap: Hono answers with the first route that matches, so `/users/me`
// after `/users/{id}`, as the document has them, is never reached.
Deno.test('e2e - the app mounts every route, chained, a literal segment before a parameter', () => {
  assertStringIncludes(
    artifacts['src/routes/app.generated.ts'],
    `export const app = new Hono<AppEnv>()
  .route('/', getApiSearchRoute)
  .route('/', createApiSessionsRoute)
  .route('/', getApiUsersRoute)
  .route('/', createApiUsersRoute)
  .route('/', getApiUsersMeRoute)
  .route('/', getApiUsersIdRoute)
  .route('/', deleteApiUsersIdRoute)
  .route('/', getApiUsersIdAvatarRoute)
  .route('/', updateApiUsersIdAvatarRoute);`,
  )
})

Deno.test('e2e - a route imports its handler, the hand-written deps and each model it names', () => {
  const header = route('users/createApiUsersRoute').split('\n\n')[0]

  assertEquals(header.split('\n').toSorted(), [
    "import type {ContentfulStatusCode} from 'hono/utils/http-status'",
    "import {authorize, invalid, type AppEnv} from '@/routes/deps.ts'",
    "import {createApiUsers} from '@/routes/handlers/users.ts'",
    "import {newUser} from '@/types/newUser.generated.ts'",
    "import {problem} from '@/types/problem.generated.ts'",
    "import {type Context, Hono} from 'hono'",
    "import {user} from '@/types/user.generated.ts'",
    "import {zValidator} from '@hono/zod-validator'",
    "import {z} from 'zod'",
  ])
})

// The trap: the route reads its schemas when the module loads, so a schema
// defined after the route is a ReferenceError at startup, not a type error.
Deno.test('e2e - the schemas of a route are defined before the route', () => {
  const file = route('users/getApiUsersRoute')

  const schemas = [
    'export const getApiUsersQuery = ',
    'export const getApiUsersHeaders = ',
    'export const getApiUsersCookies = ',
    'export const getApiUsersResponse200 = ',
  ]

  for (const schema of schemas) {
    assertEquals(
      file.indexOf(schema) < file.indexOf('export const getApiUsersRoute = '),
      true,
      schema,
    )
  }
})

Deno.test('e2e - parameters of each location have a validator and reach the handler', () => {
  const file = route('users/getApiUsersRoute')

  assertStringIncludes(
    file,
    "new Hono<AppEnv>().get('/users', zValidator('query', getApiUsersQuery, invalid), zValidator('header', getApiUsersHeaders, invalid), zValidator('cookie', getApiUsersCookies, invalid), async (c) => {",
  )
  assertStringIncludes(
    file,
    "await getApiUsers({ context: c, query: c.req.valid('query'), headers: c.req.valid('header'), cookies: c.req.valid('cookie') })",
  )
  assertStringIncludes(
    file,
    'export type GetApiUsersInput = { context: Context<AppEnv>, query: z.output<typeof getApiUsersQuery>, headers: z.output<typeof getApiUsersHeaders>, cookies: z.output<typeof getApiUsersCookies> };',
  )
})

// The parser makes the inline response object a component: the route imports its model.
Deno.test('e2e - the route imports the model of an inline response object', () => {
  assertStringIncludes(
    route('search/getApiSearchRoute'),
    "import {getApiSearchResponse} from '@/types/getApiSearchResponse.generated.ts'",
  )
})

// The trap: Hono gives each parameter as text, so `z.number()` refuses every request.
Deno.test('e2e - the schema of parameters reads numbers, booleans and arrays from text', () => {
  assertStringIncludes(
    route('search/getApiSearchRoute'),
    'export const getApiSearchQuery = z.object({limit: z.preprocess((value) => typeof value === "string" && value.trim() === "" ? undefined : value, z.coerce.number().int().gte(1)), active: z.stringbool(), tags: z.preprocess((value) => Array.isArray(value) ? value : [value], z.array(z.string())), q: ',
  )
})

// The trap: the parser makes the union of `q` a model, and a model reads
// JSON. It refuses the text `10` for a number.
Deno.test('e2e - a parameter that is a model is the twin of the model that reads text', () => {
  assertStringIncludes(
    route('search/getApiSearchRoute'),
    'q: getApiSearchQParamFromString.optional(), page: pageSizeFromString.optional(), mode: getApiSearchModeParam.optional()});',
  )
  assertEquals(
    artifacts['src/types/getApiSearchQParamFromString.generated.ts'],
    `import {z} from 'zod'

export const getApiSearchQParamFromString = z.union([z.preprocess((value) => typeof value === "string" && value.trim() === "" ? undefined : value, z.coerce.number().int()), z.stringbool()]);
`,
  )
})

Deno.test('e2e - the security requirements go to authorize as the document states them', () => {
  assertStringIncludes(
    route('users/createApiUsersRoute'),
    `.post('/users', authorize([{"bearerAuth":[]}, {"oauth":["users:write"]}]), zValidator('json', newUser, invalid), async (c) => {`,
  )
})

Deno.test('e2e - an operation with no security has no gate', () => {
  assertEquals(route('users/getApiUsersIdRoute').includes('authorize'), false)
})

Deno.test('e2e - each named status is a member of the result and a case of the switch', () => {
  const file = route('users/getApiUsersIdRoute')

  assertStringIncludes(
    file,
    'export type GetApiUsersIdResult = { status: 200; body: z.input<typeof user> } | { status: 404; body: z.input<typeof problem> };',
  )
  assertStringIncludes(file, 'return c.json(user.parse(result.body), 200)')
  assertStringIncludes(file, 'return c.json(problem.parse(result.body), 404)')
  assertStringIncludes(
    file,
    'export type GetApiUsersIdHandler = (input: GetApiUsersIdInput) => GetApiUsersIdResult | Promise<GetApiUsersIdResult>;',
  )
})

// The trap: with `status: number` on the `default` member, TypeScript cannot
// tell it from the member of `201`, and a handler can return `201` with the
// body of an error.
Deno.test('e2e - `default` is a member for each status the operation does not name, served after the switch', () => {
  const file = route('users/createApiUsersRoute')

  assertStringIncludes(
    file,
    'export type CreateApiUsersResult = { status: 201; body: z.input<typeof user> } | { status: 422; body: z.input<typeof problem> } | { status: Exclude<ContentfulStatusCode, 201 | 422>; body: z.input<typeof problem> };',
  )
  assertStringIncludes(
    file,
    `        return c.json(problem.parse(result.body), 422)
      }

      return c.json(problem.parse(result.body), result.status)`,
  )
})

Deno.test('e2e - a `default` with no content is served with its status and no body', () => {
  const file = edge['src/routes/status/getApiStatusRoute.generated.ts']

  assertStringIncludes(
    file,
    'export type GetApiStatusResult = { status: 204 } | { status: Exclude<StatusCode, 204> };',
  )
  assertStringIncludes(file, 'return c.body(null, result.status)')
})

Deno.test('e2e - an operation with no `default` has nothing after the switch', () => {
  assertEquals(route('users/getApiUsersIdRoute').includes('result.status)'), true)
  assertEquals(route('users/getApiUsersIdRoute').includes(', result.status)'), false)
})

Deno.test('e2e - a response with no content is served with no body', () => {
  const file = route('users/deleteApiUsersIdRoute')

  assertStringIncludes(file, 'export type DeleteApiUsersIdResult = { status: 204 };')
  assertStringIncludes(file, 'return c.body(null, 204)')
})

Deno.test('e2e - a response that is not JSON is served unread, under its media type', () => {
  const file = route('users/getApiUsersIdAvatarRoute')

  assertStringIncludes(
    file,
    'export type GetApiUsersIdAvatarResult = { status: 200; body: string | ArrayBuffer | ReadableStream<Uint8Array> };',
  )
  assertStringIncludes(file, "return c.body(result.body, 200, { 'Content-Type': 'image/png' })")
})

Deno.test('e2e - a body no validator parses reaches the handler as its stream', () => {
  const file = route('users/updateApiUsersIdAvatarRoute')

  assertStringIncludes(
    file,
    "await updateApiUsersIdAvatar({ context: c, params: c.req.valid('param'), body: c.req.raw.body })",
  )
  assertStringIncludes(
    file,
    'params: z.output<typeof updateApiUsersIdAvatarParams>, body: ReadableStream<Uint8Array> | null };',
  )
  assertEquals(file.includes("zValidator('json'"), false)
})

Deno.test('e2e - a form body is validated as a form', () => {
  const file = route('sessions/createApiSessionsRoute')

  assertStringIncludes(file, "zValidator('form', createApiSessionsBody, invalid)")
  assertStringIncludes(file, "body: c.req.valid('form')")
})

Deno.test('e2e - an operation that names no status has no route and no error', () => {
  assertEquals(Object.keys(artifacts).filter((path) => path.includes('Health')), [])
  assertEquals(artifacts['src/routes/app.generated.ts'].includes('Health'), false)
  assertNoResultErrors(manifest)
})

const edge = runE2eFixture({
  peers,
  id: '@skmtc/gen-hono',
  entry: honoEntry,
  document: edgeDocument,
}).artifacts

// The trap: core gives `operation.security` as `nothing` when the operation
// inherits the document's, so a route that reads only its own is open.
Deno.test('e2e - an operation with no security of its own has the gate of the document', () => {
  assertStringIncludes(
    edge['src/routes/reports/getApiReportsRoute.generated.ts'],
    `.get('/reports', authorize([{"bearerAuth":[]}]), async (c) => {`,
  )
})

Deno.test('e2e - `security: []` on an operation removes the gate of the document', () => {
  assertEquals(
    edge['src/routes/status/getApiStatusRoute.generated.ts'].includes('authorize'),
    false,
  )
})

// The trap: `camelCase('-')` is empty, which gives a file in the routes root
// and a handler module named `.ts`.
Deno.test('e2e - a first segment with no letter or digit names no resource', () => {
  const file = edge['src/routes/ping/getApiPingRoute.generated.ts']

  assertStringIncludes(file, "import {getApiPing} from '@/routes/handlers/ping.ts'")
})

// The trap: `c.body(null, 100)` type-checks, and `new Response` throws on it.
Deno.test('e2e - a 1XX status is no member and no case', () => {
  const file = edge['src/routes/ping/getApiPingRoute.generated.ts']

  assertStringIncludes(file, 'export type GetApiPingResult = { status: 204 };')
  assertEquals(file.includes('100'), false)
})

Deno.test('e2e - a 204 that the document gives a body is served with none', () => {
  const file = edge['src/routes/reports/deleteApiReportsRoute.generated.ts']

  assertStringIncludes(file, 'export type DeleteApiReportsResult = { status: 204 };')
  assertStringIncludes(file, 'return c.body(null, 204)')
})

Deno.test('e2e - a multipart body is not validated: the handler gets its stream', () => {
  const file = edge['src/routes/uploads/createApiUploadsRoute.generated.ts']

  assertEquals(file.includes('zValidator'), false)
  assertStringIncludes(file, 'body: c.req.raw.body')
})

Deno.test('e2e - a 3.2 query operation gives no artifact and no error', () => {
  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-hono',
    entry: honoEntry,
    document: queryDocument,
  })

  assertEquals(Object.keys(artifacts), [])
  assertNoResultErrors(manifest)
})

Deno.test('two operations that get one name: the second route, its types, its schemas and its handler have a number', () => {
  const toOperation = (type: 'string' | 'integer'): OpenAPIV3.PathItemObject => ({
    get: {
      tags: ['items'],
      parameters: [{ name: 'limit', in: 'query', schema: { type } }],
      responses: { '204': { description: 'done' } },
    },
  })

  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-hono',
    entry: honoEntry,
    document: {
      openapi: '3.0.3',
      info: { title: 'One name', version: '1.0.0' },
      paths: { '/items': toOperation('string'), '/items?': toOperation('integer') },
    },
  })

  assertNoResultErrors(manifest)

  const output = artifacts['src/routes/items/getApiItemsRoute.generated.ts']

  assertStringIncludes(output, "export const getApiItemsRoute = new Hono<AppEnv>().get('/items',")
  assertStringIncludes(output, "export const getApiItemsRoute2 = new Hono<AppEnv>().get('/items?',")
  assertStringIncludes(output, "import {getApiItems, getApiItems2} from '@/routes/handlers/items.ts'")
  assertEquals(output.split('await getApiItems({').length, 2)
  assertEquals(output.split('await getApiItems2({').length, 2)
  assertStringIncludes(output, 'export const getApiItemsQuery = ')
  assertStringIncludes(output, "zValidator('query', getApiItems2Query, invalid)")
  assertStringIncludes(
    output,
    'export type GetApiItemsInput2 = { context: Context<AppEnv>, query: z.output<typeof getApiItems2Query> }',
  )
  assertStringIncludes(
    output,
    'export type GetApiItemsHandler2 = (input: GetApiItemsInput2) => GetApiItemsResult2 | ',
  )
  assertStringIncludes(JSON.stringify(manifest.parseIssues), 'DUPLICATE_NAME')
})

/** The operations of `paths`, each with one query parameter, as gen-hono writes them. */
const runPaths = (paths: string[], skip: SkipPaths = {}) =>
  runE2eFixture({
    peers,
    id: '@skmtc/gen-hono',
    entry: honoEntry,
    document: {
      openapi: '3.0.3',
      info: { title: 'One name', version: '1.0.0' },
      paths: Object.fromEntries(paths.map((path) => [path, {
        get: {
          parameters: [{ name: 'limit', in: 'query', schema: { type: 'string' } }],
          responses: { '204': { description: 'done' } },
        },
      }])),
    },
    skip,
  })

// The two routes are in two files, so only the app holds both names.
Deno.test('two operations of two folders that get one name: the names of the second have a number', () => {
  const { artifacts, manifest } = runPaths(['/a/items', '/a-items'])

  assertNoResultErrors(manifest)

  const first = artifacts['src/routes/a/getApiAItemsRoute.generated.ts']
  const second = artifacts['src/routes/aItems/getApiAItemsRoute.generated.ts']
  const app = artifacts['src/routes/app.generated.ts']

  assertStringIncludes(first, "export const getApiAItemsRoute = new Hono<AppEnv>().get('/a/items',")
  assertStringIncludes(first, "import {getApiAItems} from '@/routes/handlers/a.ts'")
  assertStringIncludes(
    second,
    "export const getApiAItemsRoute2 = new Hono<AppEnv>().get('/a-items',",
  )
  assertStringIncludes(second, "import {getApiAItems2} from '@/routes/handlers/aItems.ts'")
  assertStringIncludes(second, "zValidator('query', getApiAItems2Query, invalid)")
  assertStringIncludes(second, 'export type GetApiAItemsInput2 = ')
  assertStringIncludes(second, 'export type GetApiAItemsResult2 = ')
  assertStringIncludes(
    second,
    'export type GetApiAItemsHandler2 = (input: GetApiAItemsInput2) => GetApiAItemsResult2 | ',
  )
  assertStringIncludes(app, ".route('/', getApiAItemsRoute)")
  assertStringIncludes(app, ".route('/', getApiAItemsRoute2)")
  assertEquals(manifest.parseIssues.map(({ type, location }) => ({ type, location })), [
    { type: 'DUPLICATE_NAME', location: '@skmtc/gen-hono|/a-items|get|main' },
  ])
})

Deno.test('a number is never the end of the name of another operation', () => {
  const { artifacts, manifest } = runPaths(['/a/items', '/a/items?', '/a-items', '/a/items2'])

  assertNoResultErrors(manifest)

  const calls = Object.values(artifacts)
    .flatMap((file) => [...file.matchAll(/await (\w+)\(/g)])
    .map(([, name]) => name)

  assertEquals(calls.toSorted(), [
    'getApiAItems',
    'getApiAItems2',
    'getApiAItems3',
    'getApiAItems4',
  ])
})

Deno.test('an operation that the run leaves out takes no name and no number', () => {
  const { artifacts, manifest } = runPaths(['/a/items', '/a-items'], { '/a/items': { get: [] } })

  assertNoResultErrors(manifest)
  assertEquals(manifest.parseIssues, [])

  assertStringIncludes(
    artifacts['src/routes/aItems/getApiAItemsRoute.generated.ts'],
    "export const getApiAItemsRoute = new Hono<AppEnv>().get('/a-items',",
  )
})
