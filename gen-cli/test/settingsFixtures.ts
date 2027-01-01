import { toDocumentObject } from './support.ts'
import type { OpenAPIV3 } from 'openapi-types'

const accountId = { name: 'account_id', in: 'path', required: true, schema: { type: 'string' } }
const databaseId = {
  name: 'database_id',
  in: 'path',
  required: true,
  description: 'D1 database identifier (UUID).',
  schema: { type: 'string' },
}
const ok = { '200': { description: 'OK' } }

/**
 * D1-like operations, as in the Cloudflare spec. The paths alone name them
 * `accounts d1 database ...`: {@link d1Settings} names them `d1 ...`.
 */
export const d1Document: OpenAPIV3.Document = toDocumentObject({
  openapi: '3.0.3',
  info: { title: 'Fixture API', version: '1.2.3' },
  servers: [{ url: 'https://{host}/client/v4', variables: { host: { default: 'api.example.com' } } }],
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } } },
  security: [{ bearerAuth: [] }],
  paths: {
    '/accounts/{account_id}/d1/database': {
      get: {
        summary: 'List D1 Databases',
        parameters: [
          accountId,
          { name: 'name', in: 'query', description: 'A database name to search for.', schema: { type: 'string' } },
          {
            name: 'page',
            in: 'query',
            description: 'Page number.',
            schema: { type: 'integer', default: 1, minimum: 1 },
          },
          {
            name: 'order',
            in: 'query',
            description: 'Sort order.',
            schema: { type: 'string', enum: ['asc', 'desc'] },
          },
          { name: 'Authorization', in: 'header', schema: { type: 'string' } },
        ],
        responses: ok,
      },
    },
    '/accounts/{account_id}/d1/database/{database_id}': {
      get: {
        summary: 'Get D1 Database',
        parameters: [accountId, databaseId],
        responses: ok,
      },
      delete: {
        summary: 'Delete D1 Database',
        parameters: [accountId, databaseId],
        responses: ok,
      },
    },
    '/accounts/{account_id}/d1/database/{database_id}/query': {
      post: {
        summary: 'Query D1 Database',
        parameters: [databaseId, accountId],
        responses: ok,
      },
    },
    '/accounts/{account_id}/d1/database/{database_id}/time_travel/restore': {
      post: {
        summary: 'Restore D1 Database to a bookmark',
        parameters: [
          accountId,
          databaseId,
          { name: 'bookmark', in: 'query', description: 'A bookmark to restore to.', schema: { type: 'string' } },
          { name: 'force', in: 'query', description: 'Restore over newer data.', schema: { type: 'boolean' } },
          { name: 'cf-version', in: 'header', description: 'API version.', schema: { type: 'string' } },
        ],
        responses: ok,
      },
    },
  },
}, 'd1Document')

const databases = '/accounts/{account_id}/d1/database'
const database = `${databases}/{database_id}`

/**
 * The settings of a project for {@link d1Document}, as under
 * `settings.enrichments[id]` of its `skmtc.config.json`: the help of the
 * groups, and the group, the name and the behavior of each command.
 */
export const d1Settings: Record<string, unknown> = {
  _generator: {
    groups: {
      d1: { description: 'D1 databases.' },
      // A group name is matched as a name: `time_travel` is the group `time-travel`.
      'd1.time_travel': { description: 'Restore a database from a bookmark.', epilogue: 'See the D1 docs.' },
    },
  },
  [databases]: { get: { main: { group: 'd1', name: 'list', availability: 'beta' } } },
  [database]: {
    get: { main: { group: 'd1', name: 'get', hidden: true } },
    delete: { main: { group: 'd1', name: 'delete', confirm: 'This deletes the database.' } },
  },
  [`${database}/query`]: { post: { main: { group: 'd1', name: 'query' } } },
  [`${database}/time_travel/restore`]: {
    post: { main: { group: 'd1.time_travel', name: 'restore', parameters: { bookmark: { required: true } } } },
  },
}
