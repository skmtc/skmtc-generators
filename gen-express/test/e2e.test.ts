/**
 * A full Parse → Generate → Render run over a shared fixture. Artifact keys and
 * import text are where a host-specific path separator shows (an OS-aware
 * `join` spelled `@/types/x.ts` as `@\types\x.ts` on Windows), so they are
 * pinned here and run on both the Linux and the Windows runner.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import {
  assertNoResultErrors,
  operationDocument,
  parameterNamesDocument,
  queryDocument,
  runE2eFixture,
  toGeneratedUrl
} from '@skmtc/test-support'
import type { OpenAPIV3 } from 'openapi-types'
import { peers } from './helpers/peers.ts'
import { expressEntry } from '../src/mod.ts'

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
  id: '@skmtc/gen-express',
  entry: expressEntry,
  document: operationDocument
})

Deno.test('e2e - artifact keys are forward-slash paths under basePath', () => {
  assertEquals(Object.keys(artifacts).sort(), [
    'src/types/newUser.generated.ts',
    'src/users/routes.generated.ts'
  ])
})

Deno.test('e2e - the routes file imports parse and name workspace paths with forward slashes', () => {
  const header = artifacts['src/users/routes.generated.ts'].split('\n\n')[0]

  assertEquals(header.split('\n'), [
    "import {Router, Request, Response, NextFunction} from 'express'",
    "import {getUsersService, postUsersService} from '@/users/services.ts'",
    "import {newUser} from '@/types/newUser.generated.ts'",
    "import * as v from 'valibot'"
  ])
})

Deno.test('e2e - a 3.2 query operation gives no artifact and no error', () => {
  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-express',
    entry: expressEntry,
    document: queryDocument
  })

  assertEquals(Object.keys(artifacts), [])
  assertEquals(manifest.parseIssues.filter(issue => issue.level === 'error'), [])
  assertNoResultErrors(manifest)
})

/** What a handler reads from `req`, and what it calls on `res`. */
type Handler = (
  req: { params: Record<string, string>; query: Record<string, string> },
  res: { json: (body: unknown) => void },
  next: (error: unknown) => void
) => Promise<void>

type RoutesModule = { app: { handlers: Record<string, Handler> } }

Deno.test('e2e - parameter names that cannot be variables parse, and the service gets their document names', async () => {
  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-express',
    entry: expressEntry,
    document: parameterNamesDocument
  })

  assertNoResultErrors(manifest)

  const routes = artifacts['src/teams/routes.generated.ts']

  // Each service returns its arguments, so the response is what the service got.
  const { app }: RoutesModule = await import(
    toGeneratedUrl(routes, {
      express: `export const Router = () => {
        const handlers = {}
        return { handlers, get: (path, handler) => { handlers[path] = handler } }
      }`,
      '@/teams/services.ts': `const service = args => async () => args
      export { service as getTeamsEnterpriseTeamService, service as getTeamsTeamIdMembersService }`
    })
  )

  const bodies: unknown[] = []

  await app.handlers['/teams/:enterpriseTeam'](
    { params: { enterpriseTeam: 'core' }, query: { 'actor.ip': '127.0.0.1', export: 'csv' } },
    { json: body => bodies.push(body) },
    error => {
      throw error
    }
  )

  assertEquals(bodies, [{ params: { 'enterprise-team': 'core', 'actor.ip': '127.0.0.1', export: 'csv' } }])

  assertStringIncludes(routes, `app.get('/teams/:enterpriseTeam', `)
  assertStringIncludes(routes, 'const {enterpriseTeam} = req.params\n')
  assertStringIncludes(routes, `const {'actor.ip': actorIp, export: exportValue} = req.query\n`)
  assertStringIncludes(
    routes,
    `params: {'enterprise-team': enterpriseTeam, 'actor.ip': actorIp, export: exportValue}}`
  )

  // A name that can be a variable renders alone.
  assertStringIncludes(routes, `app.get('/teams/:team_id/members', `)
  assertStringIncludes(routes, 'const {team_id} = req.params\n')
  assertStringIncludes(routes, 'const {pageSize} = req.query\n')
  assertStringIncludes(routes, 'params: {team_id, pageSize}}')
})

// The trap: core gives `operation.security` as `nothing` when the operation
// inherits the document's, so a route that reads only its own is open.
Deno.test('e2e - an operation with no security of its own has the auth of the document', () => {
  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-express',
    entry: expressEntry,
    document: securityDocument
  })

  assertNoResultErrors(manifest)

  const routes = artifacts['src/reports/routes.generated.ts']

  assertStringIncludes(routes, `app.get('/reports', authMiddleware, `)
  assertStringIncludes(routes, `import {authMiddleware} from '@/_shared/middleware.ts'`)
})

Deno.test('e2e - `security: []` on an operation removes the auth of the document', () => {
  const { artifacts } = runE2eFixture({
    peers,
    id: '@skmtc/gen-express',
    entry: expressEntry,
    document: { ...securityDocument, paths: { '/reports': { get: openReports } } }
  })

  assertEquals(artifacts['src/reports/routes.generated.ts'].includes('authMiddleware'), false)
})

// The params of the app held the segment as the path writes it, so the two
// spellings gave one app with two params, and the run stopped.
Deno.test('e2e - two paths whose first segments differ only in case share one app', () => {
  const text: OpenAPIV3.ResponsesObject = {
    '200': { description: 'ok', content: { 'application/json': { schema: { type: 'string' } } } }
  }

  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-express',
    entry: expressEntry,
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
  assertEquals(Object.keys(artifacts), ['src/support-items/routes.generated.ts'])

  const app = artifacts['src/support-items/routes.generated.ts']

  assertStringIncludes(app, `app.get('/support-items', `)
  assertStringIncludes(app, `app.get('/support-Items/:id', `)
  // The services of both are in the folder of the app too.
  assertStringIncludes(app, `import {getSupportItemsService, getSupportItemsIdService} from '@/support-items/services.ts'`)
})

// The folder was the first spelling of the document, also when the run leaves
// out each operation of that spelling. The import then lost the hand-written
// `users/services.ts`.
Deno.test('e2e - an operation that `settings.skip` names does not spell the folder', () => {
  const responses: OpenAPIV3.ResponsesObject = { '204': { description: 'done' } }

  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-express',
    entry: expressEntry,
    document: {
      openapi: '3.0.3',
      info: { title: 'Case', version: '1.0.0' },
      paths: { '/Users': { get: { responses } }, '/users/list': { get: { responses } } }
    },
    skip: { '/Users': { get: [] } }
  })

  assertEquals(manifest.parseIssues.filter(({ type }) => type === 'RUN_FAILED'), [])
  assertEquals(Object.keys(artifacts), ['src/users/routes.generated.ts'])
  assertStringIncludes(artifacts['src/users/routes.generated.ts'], `import {getUsersListService} from '@/users/services.ts'`)
})
