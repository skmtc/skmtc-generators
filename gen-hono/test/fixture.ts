import type { OpenAPIV3 } from 'openapi-types'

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
    '/sessions': {
      post: {
        requestBody: {
          required: true,
          content: {
            'application/x-www-form-urlencoded': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: { email: { type: 'string' }, password: { type: 'string' } },
              },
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
