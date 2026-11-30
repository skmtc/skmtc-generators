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
import { peers } from './helpers/peers.ts'
import { supabaseHonoEntry } from '../src/mod.ts'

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

const toParameterNamesApi = (): string => {
  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-supabase-hono',
    entry: supabaseHonoEntry,
    document: parameterNamesDocument
  })

  assertNoResultErrors(manifest)

  return artifacts['src/teams/api.generated.ts']
}

Deno.test('e2e - parameter names that cannot be variables parse, and the service gets their document names', async () => {
  const api = toParameterNamesApi()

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
})

Deno.test('e2e - a parameter name that can be a variable renders alone', () => {
  const api = toParameterNamesApi()

  assertStringIncludes(api, `app.get('/teams/:team_id/members', `)
  assertStringIncludes(api, 'const {team_id} = c.req.param()\n')
  assertStringIncludes(api, 'const {pageSize} = c.req.query()\n')
  assertStringIncludes(api, 'params: {team_id, pageSize}}')
})
