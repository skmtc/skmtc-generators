/** A document with the names and media types that a plain one does not have. */
export const edge = {
  openapi: '3.0.3',
  info: { title: 'Edge', version: '1.0.0' },
  paths: {
    '/users/{id}': {
      get: {
        tags: ['Request'],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
          { name: 'id', in: 'query', schema: { type: 'string' } },
          { name: 'list', in: 'query', schema: { type: 'string' } },
          { name: 'body', in: 'query', schema: { type: 'string' } },
          // The client sends no cookie: the method has no parameter for it.
          { name: 'session', in: 'cookie', schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'ok',
            content: {
              'application/json': {
                schema: { type: 'array', items: { type: 'string' } },
              },
            },
          },
        },
      },
    },
    '/users/{id}/notes': {
      patch: {
        tags: ['session'],
        description: 'Change the notes of a user.',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
          {
            name: 'in',
            in: 'query',
            schema: { type: 'array', items: { type: 'string' } },
          },
          {
            name: 'since',
            in: 'query',
            required: true,
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'filter',
            in: 'query',
            schema: { oneOf: [{ type: 'string' }, { type: 'integer' }] },
          },
          {
            name: 'If-Match',
            in: 'header',
            required: true,
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          content: {
            'application/merge-patch+json': {
              schema: {
                type: 'object',
                properties: { notes: { type: 'string' } },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'ok',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  additionalProperties: { type: 'string' },
                },
              },
            },
          },
        },
      },
      get: {
        tags: ['session'],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
          {
            name: 'shape',
            in: 'query',
            schema: { type: 'object', properties: { a: { type: 'string' } } },
          },
        ],
        responses: { '204': { description: 'none' } },
      },
      put: {
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'array', items: { type: 'string' } },
            },
          },
        },
        responses: { '204': { description: 'stored' } },
      },
    },
    '/files': {
      post: {
        tags: ['files'],
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: { file: { type: 'string', format: 'binary' } },
              },
            },
          },
        },
        responses: { '204': { description: 'stored' } },
      },
      get: {
        tags: ['files'],
        responses: {
          '200': {
            description: 'the bytes',
            content: {
              'application/octet-stream': { schema: { type: 'string' } },
            },
          },
        },
      },
      delete: {
        tags: ['files'],
        responses: { '204': { description: 'gone' } },
      },
    },
  },
}
