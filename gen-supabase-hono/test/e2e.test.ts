/**
 * A full Parse → Generate → Render run over a shared fixture. Artifact keys and
 * import text are where a host-specific path separator shows (an OS-aware
 * `join` spelled `@/types/x.ts` as `@\types\x.ts` on Windows), so they are
 * pinned here and run on both the Linux and the Windows runner.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import {
  assertNoResultErrors,
  headTraceDocument,
  operationDocument,
  parameterNamesDocument,
  queryDocument,
  runE2eFixture,
  toGeneratedUrl
} from '@skmtc/test-support'
import type { OpenAPIV3 } from 'openapi-types'
import { peers } from './helpers/peers.ts'
import { supabaseHonoEntry } from '../src/mod.ts'

/** Bearer `security` at the root, and an operation with no `security` key. */
const securityDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'Root security', version: '1.0.0' },
  security: [{ bearerAuth: [] }],
  paths: {
    '/reports': {
      get: { responses: { '200': { description: 'Reports', content: { 'application/json': { schema: { type: 'string' } } } } } }
    }
  },
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } } }
}

const openReports: OpenAPIV3.OperationObject = {
  security: [],
  responses: { '200': { description: 'Reports', content: { 'application/json': { schema: { type: 'string' } } } } }
}

const { artifacts } = runE2eFixture({
  peers,
  id: '@skmtc/gen-supabase-hono',
  entry: supabaseHonoEntry,
  document: operationDocument
})

Deno.test('e2e - artifact keys are forward-slash paths under basePath', () => {
  assertEquals(Object.keys(artifacts).sort(), [
    'src/types/newUser.generated.ts',
    'src/users/api.generated.ts'
  ])
})

Deno.test('e2e - generated imports name workspace paths with forward slashes', () => {
  assertStringIncludes(
    artifacts['src/users/api.generated.ts'],
    `import {newUser} from '@/types/newUser.generated.ts'\n`
  )
})

Deno.test('e2e - a 3.2 query operation gives no artifact and no error', () => {
  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-supabase-hono',
    entry: supabaseHonoEntry,
    document: queryDocument
  })

  assertEquals(Object.keys(artifacts), [])
  assertEquals(manifest.parseIssues.filter(issue => issue.level === 'error'), [])
  assertNoResultErrors(manifest)
})

Deno.test('e2e - head and trace operations give no artifact, since Hono has no app.head or app.trace', () => {
  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-supabase-hono',
    entry: supabaseHonoEntry,
    document: headTraceDocument
  })

  assertEquals(Object.keys(artifacts), [])
  assertNoResultErrors(manifest)
})

/** What a handler calls on Hono's context. */
type Handler = (c: {
  get: (key: string) => unknown
  req: { param: () => Record<string, string>; query: () => Record<string, string> }
  json: (body: unknown) => unknown
}) => Promise<unknown>

type ApiModule = { app: { handlers: Record<string, Handler> } }

Deno.test('e2e - parameter names that cannot be variables parse, and the service gets their document names', async () => {
  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-supabase-hono',
    entry: supabaseHonoEntry,
    document: parameterNamesDocument
  })

  assertNoResultErrors(manifest)

  const api = artifacts['src/teams/api.generated.ts']

  // Each service returns its arguments, so the response is what the service got.
  const { app }: ApiModule = await import(
    toGeneratedUrl(api, {
      hono: `export class Hono {
        handlers = {}
        use() {}
        onError() {}
        get(path, _withSupabase, handler) { this.handlers[path] = handler }
      }`,
      'hono/cors': 'export const cors = () => {}',
      // The file reads SENTRY_DSN_SUPABASE when it loads.
      '@hono/sentry': 'export const sentry = () => {}',
      '@/teams/services.ts': `const service = args => async () => args
      export { service as getTeamsEnterpriseTeamApi, service as getTeamsTeamIdMembersApi }`,
      '@/_shared/middleware.ts': 'export const withSupabase = () => {}'
    })
  )

  const body = await app.handlers['/teams/:enterprise-team']({
    get: key => key,
    req: {
      param: () => ({ 'enterprise-team': 'core' }),
      query: () => ({ 'actor.ip': '127.0.0.1', export: 'csv' })
    },
    json: body => body
  })

  assertEquals(body, {
    supabase: 'supabase',
    params: { 'enterprise-team': 'core', 'actor.ip': '127.0.0.1', export: 'csv' }
  })

  assertStringIncludes(api, `app.get('/teams/:enterprise-team', `)
  assertStringIncludes(api, `const {'enterprise-team': enterpriseTeam} = c.req.param()\n`)
  assertStringIncludes(api, `const {'actor.ip': actorIp, export: exportValue} = c.req.query()\n`)
  assertStringIncludes(
    api,
    `params: {'enterprise-team': enterpriseTeam, 'actor.ip': actorIp, export: exportValue}}`
  )

  // A name that can be a variable renders alone.
  assertStringIncludes(api, `app.get('/teams/:team_id/members', `)
  assertStringIncludes(api, 'const {team_id} = c.req.param()\n')
  assertStringIncludes(api, 'const {pageSize} = c.req.query()\n')
  assertStringIncludes(api, 'params: {team_id, pageSize}}')
})

// The trap: core gives `operation.security` as `nothing` when the operation
// inherits the document's, so a route that reads only its own is open.
Deno.test('e2e - an operation with no security of its own has the auth of the document', () => {
  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-supabase-hono',
    entry: supabaseHonoEntry,
    document: securityDocument
  })

  assertNoResultErrors(manifest)

  const api = artifacts['src/reports/api.generated.ts']

  assertStringIncludes(api, `app.get('/reports', withSupabase, withClaims, `)
  assertStringIncludes(api, `claims: c.get('claims')`)
})

Deno.test('e2e - `security: []` on an operation removes the auth of the document', () => {
  const { artifacts } = runE2eFixture({
    peers,
    id: '@skmtc/gen-supabase-hono',
    entry: supabaseHonoEntry,
    document: { ...securityDocument, paths: { '/reports': { get: openReports } } }
  })

  assertEquals(artifacts['src/reports/api.generated.ts'].includes('withClaims'), false)
})

// The params of the app held the segment as the path writes it, so the two
// spellings gave one app with two params, and the run stopped.
Deno.test('e2e - two paths whose first segments differ only in case share one app', () => {
  const text: OpenAPIV3.ResponsesObject = {
    '200': { description: 'ok', content: { 'application/json': { schema: { type: 'string' } } } }
  }

  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-supabase-hono',
    entry: supabaseHonoEntry,
    document: {
      openapi: '3.0.3',
      info: { title: 'Case', version: '1.0.0' },
      paths: {
        '/support-items': { get: { responses: text } },
        '/support-Items/{id}': {
          get: {
            parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
            responses: text
          }
        }
      }
    }
  })

  assertEquals(manifest.parseIssues.filter(({ type }) => type === 'RUN_FAILED'), [])
  assertEquals(Object.keys(artifacts), ['src/support-items/api.generated.ts'])

  const app = artifacts['src/support-items/api.generated.ts']

  assertStringIncludes(app, `app.get('/support-items', `)
  assertStringIncludes(app, `app.get('/support-Items/:id', `)
  // The services of both are in the folder of the app too.
  assertStringIncludes(app, `import {getSupportItemsApi, getSupportItemsIdApi} from '@/support-items/services.ts'`)
})

// The folder was the first spelling of the document, also when the run leaves
// out each operation of that spelling. The import then lost the hand-written
// `users/services.ts`.
Deno.test('e2e - an operation that `settings.skip` names does not spell the folder', () => {
  const responses: OpenAPIV3.ResponsesObject = { '204': { description: 'done' } }

  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-supabase-hono',
    entry: supabaseHonoEntry,
    document: {
      openapi: '3.0.3',
      info: { title: 'Case', version: '1.0.0' },
      paths: { '/Users': { get: { responses } }, '/users/list': { get: { responses } } }
    },
    skip: { '/Users': { get: [] } }
  })

  assertEquals(manifest.parseIssues.filter(({ type }) => type === 'RUN_FAILED'), [])
  assertEquals(Object.keys(artifacts), ['src/users/api.generated.ts'])
  assertStringIncludes(artifacts['src/users/api.generated.ts'], `import {getUsersListApi} from '@/users/services.ts'`)
})

// The folder was the first spelling of the document, also when the run leaves
// out each operation of that spelling. The import then lost the hand-written
// `users/services.ts`.
Deno.test('e2e - an operation of a method that is not supported does not spell the folder', () => {
  const responses: OpenAPIV3.ResponsesObject = { '204': { description: 'done' } }

  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-supabase-hono',
    entry: supabaseHonoEntry,
    document: {
      openapi: '3.0.3',
      info: { title: 'Case', version: '1.0.0' },
      paths: { '/Users': { trace: { responses } }, '/users': { get: { responses } } }
    }
  })

  assertEquals(manifest.parseIssues.filter(({ type }) => type === 'RUN_FAILED'), [])
  assertEquals(Object.keys(artifacts), ['src/users/api.generated.ts'])
  assertStringIncludes(artifacts['src/users/api.generated.ts'], `import {getUsersApi} from '@/users/services.ts'`)
})
