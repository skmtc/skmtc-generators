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

/** Models with the names of what the hand-written client declares, and of a type that Rust code reads with no path. */
export const names = {
  openapi: '3.0.3',
  info: { title: 'Names', version: '1.0.0' },
  paths: {
    '/faults': {
      get: {
        responses: {
          '200': {
            description: 'ok',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Error' },
              },
            },
          },
        },
      },
      post: {
        requestBody: {
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Client' },
            },
          },
        },
        responses: {
          '200': {
            description: 'ok',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Result' },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Error: { type: 'object', properties: { message: { type: 'string' } } },
      Client: { type: 'object', properties: { name: { type: 'string' } } },
      Result: { type: 'object', properties: { ok: { type: 'boolean' } } },
    },
  },
}
