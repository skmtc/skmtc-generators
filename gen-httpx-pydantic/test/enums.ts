const account = {
  description: 'an account',
  content: {
    'application/json': { schema: { $ref: '#/components/schemas/Account' } },
  },
}

/**
 * A document with a boolean enum and an integer enum in each place of an
 * operation: the path, the query, a header, the body and the response.
 */
export const enums = {
  openapi: '3.0.3',
  info: { title: 'Enums', version: '1.0.0' },
  paths: {
    '/accounts/{level}': {
      post: {
        tags: ['accounts'],
        parameters: [
          {
            name: 'level',
            in: 'path',
            required: true,
            schema: { type: 'integer', enum: [1, 2] },
          },
          { name: 'deleted', in: 'query', schema: { type: 'boolean', enum: [false] } },
          { name: 'page', in: 'query', schema: { type: 'integer', enum: [0, 1] } },
          { name: 'X-Dry-Run', in: 'header', schema: { type: 'boolean', enum: [true] } },
        ],
        requestBody: { required: true, content: account.content },
        responses: { '200': account },
      },
    },
    '/flags': {
      get: {
        tags: ['accounts'],
        responses: {
          '200': {
            description: 'an inline enum that can be null',
            content: {
              'application/json': {
                schema: { type: 'integer', nullable: true, enum: [0, 1, null] },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Account: {
        type: 'object',
        required: ['deleted', 'level'],
        properties: {
          deleted: { type: 'boolean', enum: [false] },
          level: { type: 'integer', enum: [1, 2] },
          flag: { oneOf: [{ type: 'boolean', enum: [false] }, { type: 'integer' }] },
          // An integer outside the enum is valid only as the number.
          count: { oneOf: [{ type: 'integer', enum: [0, 1] }, { type: 'number' }] },
          // With a plain integer in the union, it stays an integer.
          total: {
            oneOf: [{ type: 'integer', enum: [0, 1] }, { type: 'integer' }, { type: 'number' }],
          },
        },
      },
    },
  },
}
