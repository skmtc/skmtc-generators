import type { OpenAPIV3 } from 'openapi-types'

/**
 * What a document says that a route must read with care: `security` at the
 * root, an operation that removes it, a `204` that the document gives a
 * body, a `default` with no content, and a multipart body with a file.
 */
export const edgeDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'Hono edge fixture', version: '1.0.0' },
  security: [{ bearerAuth: [] }],
  paths: {
    '/reports': {
      get: { responses: { '204': { description: 'Gated by the root security' } } },
      delete: {
        responses: {
          '204': {
            description: 'A 204 with a body',
            content: { 'application/json': { schema: { type: 'object' } } },
          },
        },
      },
    },
    // The first segment has no letter or digit, so it names no resource.
    '/-/ping': {
      get: {
        security: [],
        responses: {
          '100': { description: 'A status no Response can have' },
          '204': { description: 'Up' },
        },
      },
    },
    '/status': {
      get: {
        security: [],
        responses: {
          '204': { description: 'Open to every caller' },
          default: { description: 'Any failure, with no body' },
        },
      },
    },
    '/uploads': {
      post: {
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: { file: { type: 'string', format: 'binary' } },
              },
            },
          },
        },
        responses: { '204': { description: 'Stored' } },
      },
    },
  },
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } } },
}

/**
 * A small API with one of each thing a route can declare: parameters in the
 * path, the query, a header and a cookie, a JSON body, a form body, a body no
 * validator parses, security requirements, and responses with a JSON body,
 * with a body that is not JSON and with no body, failures among them.
 */
export const honoDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'Hono fixture', version: '1.0.0' },
  paths: {
    '/users': {
      get: {
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'x-request-id', in: 'header', required: true, schema: { type: 'string' } },
          { name: 'session', in: 'cookie', schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'Every user',
            content: {
              'application/json': {
                schema: { type: 'array', items: { $ref: '#/components/schemas/User' } },
              },
            },
          },
        },
      },
      post: {
        security: [{ bearerAuth: [] }, { oauth: ['users:write'] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/NewUser' } } },
        },
        responses: {
          '201': {
            description: 'The new user',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } },
          },
          '422': {
            description: 'The user is not valid',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Problem' } } },
          },
          default: {
            description: 'Any other failure',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Problem' } } },
          },
        },
      },
    },
    '/users/{id}': {
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
      get: {
        responses: {
          '200': {
            description: 'One user',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } },
          },
          '404': {
            description: 'No such user',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Problem' } } },
          },
        },
      },
      delete: {
        security: [{ bearerAuth: [] }],
        responses: { '204': { description: 'Gone' } },
      },
    },
    // After `/users/{id}` in the document. The app must still match it first.
    '/users/me': {
      get: {
        responses: {
          '200': {
            description: 'The caller',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } },
          },
        },
      },
    },
    '/users/{id}/avatar': {
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
      get: {
        responses: {
          '200': {
            description: 'The image',
            content: { 'image/png': { schema: { type: 'string', format: 'binary' } } },
          },
        },
      },
      put: {
        requestBody: {
          required: true,
          content: { 'image/png': { schema: { type: 'string', format: 'binary' } } },
        },
        responses: { '204': { description: 'Stored' } },
      },
    },
    // Parameters arrive as text: a number, a boolean and an array among them.
    // The parser makes the union of `q` and the enum of `mode` models of
    // their own, and `page` is a `$ref` in the document.
    '/search': {
      get: {
        parameters: [
          { name: 'limit', in: 'query', required: true, schema: { type: 'integer', minimum: 1 } },
          { name: 'active', in: 'query', required: true, schema: { type: 'boolean' } },
          {
            name: 'tags',
            in: 'query',
            required: true,
            schema: { type: 'array', items: { type: 'string' } },
          },
          { name: 'q', in: 'query', schema: { oneOf: [{ type: 'integer' }, { type: 'boolean' }] } },
          { name: 'page', in: 'query', schema: { $ref: '#/components/schemas/PageSize' } },
          { name: 'mode', in: 'query', schema: { type: 'string', enum: ['fast', 'slow'] } },
        ],
        responses: {
          '200': {
            description: 'The query, as the handler got it',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['limit', 'active', 'tags'],
                  properties: {
                    limit: { type: 'integer' },
                    active: { type: 'boolean' },
                    tags: { type: 'array', items: { type: 'string' } },
                    q: {},
                    page: { type: 'integer' },
                    mode: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/sessions': {
      post: {
        requestBody: {
          required: true,
          content: {
            // A `$ref`, as a body usually is, with a field that is not text.
            'application/x-www-form-urlencoded': {
              schema: { $ref: '#/components/schemas/Login' },
            },
          },
        },
        responses: {
          '200': {
            description: 'The session token',
            content: { 'text/plain': { schema: { type: 'string' } } },
          },
        },
      },
    },
    '/health': {
      // Only `default`: no status to serve, so the operation gets no route.
      get: { responses: { default: { description: 'Anything' } } },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer' },
      oauth: {
        type: 'oauth2',
        flows: {
          clientCredentials: { tokenUrl: '/token', scopes: { 'users:write': 'Write users' } },
        },
      },
    },
    schemas: {
      User: {
        type: 'object',
        required: ['id', 'name'],
        properties: { id: { type: 'string' }, name: { type: 'string' } },
      },
      PageSize: { type: 'integer', minimum: 1 },
      Login: {
        type: 'object',
        required: ['email', 'password', 'remember'],
        properties: {
          email: { type: 'string' },
          password: { type: 'string' },
          remember: { type: 'boolean' },
        },
      },
      NewUser: {
        type: 'object',
        required: ['name'],
        properties: { name: { type: 'string' } },
      },
      Problem: {
        type: 'object',
        required: ['message'],
        properties: { message: { type: 'string' } },
      },
    },
  },
}
