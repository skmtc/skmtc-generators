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
    // Two tags that give the names of members of the hand-written client:
    // its field `_httpClient`, and `Json`, which was once the name of a field.
    '/http-client': {
      get: {
        tags: ['httpClient'],
        responses: { '204': { description: 'none' } },
      },
    },
    '/json': {
      get: {
        tags: ['json'],
        responses: { '204': { description: 'none' } },
      },
    },
  },
}
