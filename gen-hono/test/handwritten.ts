/**
 * The files a project writes by hand beside the generated routes, as source
 * text, for the fixture in `fixture.ts`. The typecheck test writes them next
 * to a run's artifacts.
 */

/** `@/routes/deps.ts`: what the document cannot state. */
export const deps = `import type { Context, MiddlewareHandler } from 'hono'

export type AppEnv = { Variables: { requestId: string } }

type Requirement = Readonly<Record<string, readonly string[]>>

// Any one requirement lets a caller in. This server checks one scheme only.
export const authorize = (requirements: readonly Requirement[]): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    const token = c.req.header('authorization')
    const satisfied = requirements.some((requirement) =>
      Object.keys(requirement).every((scheme) => scheme === 'bearerAuth' && token === 'Bearer secret')
    )

    if (!satisfied) {
      return c.json({ message: 'unauthorized' }, 401)
    }

    await next()
  }

export const invalid = (result: { success: boolean }, c: Context) =>
  result.success ? undefined : c.json({ message: 'invalid' }, 400)
`

/** `@/routes/handlers/users.ts` */
export const usersHandlers =
  `import type { GetApiUsersHandler } from '@/routes/users/getApiUsersRoute.generated.ts'
import type { CreateApiUsersHandler } from '@/routes/users/createApiUsersRoute.generated.ts'
import type { GetApiUsersIdHandler } from '@/routes/users/getApiUsersIdRoute.generated.ts'
import type { GetApiUsersMeHandler } from '@/routes/users/getApiUsersMeRoute.generated.ts'
import type { DeleteApiUsersIdHandler } from '@/routes/users/deleteApiUsersIdRoute.generated.ts'
import type { GetApiUsersIdAvatarHandler } from '@/routes/users/getApiUsersIdAvatarRoute.generated.ts'
import type { UpdateApiUsersIdAvatarHandler } from '@/routes/users/updateApiUsersIdAvatarRoute.generated.ts'

export const getApiUsers: GetApiUsersHandler = ({ query, headers }) => ({
  status: 200,
  body: [{ id: headers['x-request-id'], name: query.search ?? 'everyone' }]
})

// \`secret\` is not in the document, so the route must not serve it.
const withSecret = (name: string): { id: string; name: string } => {
  const stored = { id: 'u1', name, secret: 'hash' }

  return stored
}

export const createApiUsers: CreateApiUsersHandler = ({ body }) =>
  body.name === 'boom'
    // No response of the operation names 503: it is the \`default\` response.
    ? { status: 503, body: { message: 'try later' } }
    : body.name === 'taken'
    ? { status: 422, body: { message: 'taken' } }
    : { status: 201, body: withSecret(body.name) }

export const getApiUsersId: GetApiUsersIdHandler = ({ params }) =>
  params.id === 'u1'
    ? { status: 200, body: { id: 'u1', name: 'Ada' } }
    : { status: 404, body: { message: 'no such user' } }

export const getApiUsersMe: GetApiUsersMeHandler = () => ({
  status: 200,
  body: { id: 'me', name: 'Me' }
})

export const deleteApiUsersId: DeleteApiUsersIdHandler = () => ({ status: 204 })

export const getApiUsersIdAvatar: GetApiUsersIdAvatarHandler = () => ({
  status: 200,
  body: new Uint8Array([1, 2, 3]).buffer
})

export const updateApiUsersIdAvatar: UpdateApiUsersIdAvatarHandler = async ({ body }) => {
  await new Response(body).arrayBuffer()

  return { status: 204 }
}
`

/** `@/routes/handlers/search.ts` */
export const searchHandlers =
  `import type { GetApiSearchHandler } from '@/routes/search/getApiSearchRoute.generated.ts'

// The body is typed as the query is: the query is passed as it is.
export const getApiSearch: GetApiSearchHandler = ({ query }) => ({ status: 200, body: query })
`

/** `@/routes/handlers/sessions.ts` */
export const sessionsHandlers =
  `import type { CreateApiSessionsHandler } from '@/routes/sessions/createApiSessionsRoute.generated.ts'

export const createApiSessions: CreateApiSessionsHandler = ({ body }) => ({
  status: 200,
  body: \`token-for-\${body.email}:\${body.remember}\`
})
`

/**
 * A file that sends requests to the generated app and throws on the first
 * answer that is wrong. The typecheck test loads it, so a route that
 * compiles and serves the wrong thing fails there.
 */
export const consumer = `import { hc } from 'hono/client'
import { app } from '@/routes/app.generated.ts'

const expectations: [string, Request, number, string][] = [
  ['a query and a header reach the handler', new Request('http://x/users?search=ada', { headers: { 'x-request-id': 'r1' } }), 200, '[{"id":"r1","name":"ada"}]'],
  ['a missing required header is refused', new Request('http://x/users'), 400, '{"message":"invalid"}'],
  ['a literal path is not answered by the parameter path before it in the document', new Request('http://x/users/me'), 200, '{"id":"me","name":"Me"}'],
  ['a number, a boolean and an array are read from the text of the query', new Request('http://x/search?limit=2&active=false&tags=a&tags=b'), 200, '{"limit":2,"active":false,"tags":["a","b"]}'],
  ['an array parameter with one value is an array', new Request('http://x/search?limit=2&active=true&tags=a'), 200, '{"limit":2,"active":true,"tags":["a"]}'],
  ['a number parameter keeps its constraints', new Request('http://x/search?limit=0&active=true&tags=a'), 400, '{"message":"invalid"}'],
  ['blank text is not the number 0', new Request('http://x/search?limit=&active=true&tags=a'), 400, '{"message":"invalid"}'],
  ['text that is not a number is refused', new Request('http://x/search?limit=two&active=true&tags=a'), 400, '{"message":"invalid"}'],
  ['a union parameter reads a number from text', new Request('http://x/search?limit=2&active=true&tags=a&q=10'), 200, '{"limit":2,"active":true,"tags":["a"],"q":10}'],
  ['a union parameter reads a boolean from text', new Request('http://x/search?limit=2&active=true&tags=a&q=true'), 200, '{"limit":2,"active":true,"tags":["a"],"q":true}'],
  ['a union parameter refuses text that no member reads', new Request('http://x/search?limit=2&active=true&tags=a&q=ten'), 400, '{"message":"invalid"}'],
  ['a parameter that is a $ref to a number is read from text', new Request('http://x/search?limit=2&active=true&tags=a&page=5&mode=fast'), 200, '{"limit":2,"active":true,"tags":["a"],"page":5,"mode":"fast"}'],
  ['a parameter that is a $ref keeps the constraints of its model', new Request('http://x/search?limit=2&active=true&tags=a&page=0'), 400, '{"message":"invalid"}'],
  ['a declared failure is served with its status', new Request('http://x/users/u2'), 404, '{"message":"no such user"}'],
  ['a gated route refuses a caller with no token', new Request('http://x/users/u1', { method: 'DELETE' }), 401, '{"message":"unauthorized"}'],
  ['a gated route lets a caller with the token in', new Request('http://x/users/u1', { method: 'DELETE', headers: { authorization: 'Bearer secret' } }), 204, ''],
  ['a body the document refuses does not reach the handler', new Request('http://x/users', { method: 'POST', headers: { authorization: 'Bearer secret', 'content-type': 'application/json' }, body: '{}' }), 400, '{"message":"invalid"}'],
  ['a key the document does not declare is not served', new Request('http://x/users', { method: 'POST', headers: { authorization: 'Bearer secret', 'content-type': 'application/json' }, body: '{"name":"Ada"}' }), 201, '{"id":"u1","name":"Ada"}'],
  ['a status the operation does not name is served as its default response', new Request('http://x/users', { method: 'POST', headers: { authorization: 'Bearer secret', 'content-type': 'application/json' }, body: '{"name":"boom"}' }), 503, '{"message":"try later"}'],
  ['a form body that is a $ref is validated, its boolean read from text, and a text body served', new Request('http://x/sessions', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'email=a%40b.c&password=p&remember=true' }), 200, 'token-for-a@b.c:true'],
  ['a stream body reaches the handler unread', new Request('http://x/users/u1/avatar', { method: 'PUT', headers: { 'content-type': 'image/png' }, body: new Uint8Array([1]) }), 204, ''],
]

for (const [name, request, status, body] of expectations) {
  const response = await app.request(request)
  const text = await response.text()

  if (response.status !== status || text !== body) {
    throw new Error(\`\${name}: expected \${status} \${body}, got \${response.status} \${text}\`)
  }
}

const avatar = await app.request('http://x/users/u1/avatar')

if (avatar.headers.get('content-type') !== 'image/png') {
  throw new Error(\`a raw body is served under the media type of the document, got \${avatar.headers.get('content-type')}\`)
}

// Hono's RPC client reads the body of each status from the app's type.
const client = hc<typeof app>('http://x', { fetch: (input: RequestInfo | URL, init?: RequestInit) => app.request(input, init) })
const response = await client.users[':id'].$get({ param: { id: 'u2' } })

if (response.status !== 404) {
  throw new Error(\`the RPC client reaches the route: expected 404, got \${response.status}\`)
}

const problem: { message: string } = await response.json()

if (problem.message !== 'no such user') {
  throw new Error(\`the RPC client reads the body of the status: got \${problem.message}\`)
}
`

/** `@/routes/handlers/items.ts`, for `/items` and `/items?`: two operations that get one name. */
export const itemsHandlers =
  `import type { GetApiItemsHandler, GetApiItemsHandler2 } from '@/routes/items/getApiItemsRoute.generated.ts'

export const getApiItems: GetApiItemsHandler = ({ query }) => {
  query.limit.toUpperCase()

  return { status: 204 }
}

export const getApiItems2: GetApiItemsHandler2 = ({ query }) => ({ status: 200, body: query.limit.toFixed() })
`

/** `@/routes/handlers/a.ts`, for `/a/items` and `/a/items2`. */
export const aHandlers =
  `import type { GetApiAItemsHandler } from '@/routes/a/getApiAItemsRoute.generated.ts'
import type { GetApiAItems2Handler } from '@/routes/a/getApiAItems2Route.generated.ts'

export const getApiAItems: GetApiAItemsHandler = ({ query }) => {
  query.limit.toUpperCase()

  return { status: 204 }
}

export const getApiAItems2: GetApiAItems2Handler = ({ query }) => {
  query.limit.toUpperCase()

  return { status: 204 }
}
`

/** `@/routes/handlers/aItems.ts`, for `/a-items`: its name is the one of `/a/items`, and `2` is taken. */
export const aItemsHandlers =
  `import type { GetApiAItemsHandler3 } from '@/routes/aItems/getApiAItemsRoute.generated.ts'

export const getApiAItems3: GetApiAItemsHandler3 = ({ query }) => {
  query.limit.toFixed()

  return { status: 204 }
}
`

/** `@/routes/handlers/aItems.ts`, for `/a-items` when the run leaves out `/a/items`: its name has no number. */
export const aItemsAloneHandlers =
  `import type { GetApiAItemsHandler } from '@/routes/aItems/getApiAItemsRoute.generated.ts'

export const getApiAItems: GetApiAItemsHandler = ({ query }) => {
  query.limit?.toUpperCase()

  return { status: 204 }
}
`
