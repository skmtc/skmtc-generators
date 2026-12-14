/**
 * A document with the values whose text on the wire is not the Ruby
 * text, and the names that the hand-written client has. The script of
 * `typecheck.test.ts` calls its SDK against a fake server.
 */
export const wire = {
  openapi: '3.0.3',
  info: { title: 'Wire', version: '1.0.0' },
  paths: {
    '/things/{id}': {
      delete: {
        tags: ['things'],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: { '204': { description: 'gone' } },
      },
      patch: {
        tags: ['things'],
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
            'application/merge-patch+json': {
              schema: { $ref: '#/components/schemas/Thing' },
            },
          },
        },
        responses: { '204': { description: 'changed' } },
      },
    },
    '/events/{at}/{ids}/{ref}': {
      get: {
        tags: ['things'],
        parameters: [
          {
            name: 'at',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'ids',
            in: 'path',
            required: true,
            schema: { type: 'array', items: { type: 'string' } },
          },
          {
            name: 'ref',
            in: 'path',
            required: true,
            schema: { oneOf: [{ type: 'string' }, { type: 'integer' }] },
          },
          {
            name: 'since',
            in: 'query',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'created',
            in: 'query',
            schema: { oneOf: [{ type: 'string' }, { type: 'integer' }] },
          },
          {
            name: 'tags',
            in: 'query',
            schema: { type: 'array', items: { type: 'string' } },
          },
          {
            name: 'X-Since',
            in: 'header',
            schema: { type: 'string', format: 'date-time' },
          },
          { name: 'X-Name', in: 'header', schema: { type: 'string' } },
        ],
        // The JSON value of the response is a string, and the method returns a Time.
        responses: {
          '200': {
            description: 'ok',
            content: {
              'application/json': {
                schema: { type: 'string', format: 'date-time' },
              },
            },
          },
        },
      },
    },
    '/bulk': {
      post: {
        tags: ['things'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'array', items: { type: 'string' } },
            },
          },
        },
        responses: { '204': { description: 'done' } },
      },
      put: {
        tags: ['things'],
        requestBody: {
          content: {
            'application/json': {
              schema: { type: 'array', items: { type: 'string' } },
            },
          },
        },
        responses: { '204': { description: 'done' } },
      },
    },
    // A number in a path and in the query.
    '/num/{n}': {
      get: {
        tags: ['things'],
        parameters: [
          { name: 'n', in: 'path', required: true, schema: { type: 'number' } },
          { name: 'since', in: 'query', schema: { type: 'number' } },
        ],
        responses: { '204': { description: 'done' } },
      },
    },
    '/patches': {
      // A body that can be absent, of another JSON media type.
      patch: {
        tags: ['things'],
        requestBody: {
          content: {
            'application/merge-patch+json': {
              schema: { $ref: '#/components/schemas/Thing' },
            },
          },
        },
        responses: { '204': { description: 'done' } },
      },
      // A required body that can be null.
      put: {
        tags: ['things'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                allOf: [{ $ref: '#/components/schemas/Thing' }],
                nullable: true,
              },
            },
          },
        },
        responses: { '204': { description: 'done' } },
      },
    },
    // A name in the path that the operation does not declare: no method.
    '/x/{a}/y/{b}': {
      get: {
        tags: ['things'],
        parameters: [
          { name: 'b', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '204': { description: 'done' } },
      },
    },
    // An object in a header, and an array of objects in the query: no method.
    '/objects': {
      get: {
        tags: ['things'],
        parameters: [
          {
            name: 'X-Obj',
            in: 'header',
            schema: {
              type: 'object',
              properties: { name: { type: 'string' } },
            },
          },
        ],
        responses: { '204': { description: 'done' } },
      },
      delete: {
        tags: ['things'],
        parameters: [
          {
            name: 'filters',
            in: 'query',
            schema: {
              type: 'array',
              items: {
                type: 'object',
                properties: { name: { type: 'string' } },
              },
            },
          },
        ],
        responses: { '204': { description: 'done' } },
      },
    },
    // A path parameter named as a variable that the method declares.
    '/convert/{response}': {
      get: {
        tags: ['things'],
        parameters: [
          {
            name: 'response',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          '200': {
            description: 'ok',
            content: {
              'application/json': {
                schema: { oneOf: [{ type: 'string' }, { type: 'integer' }] },
              },
            },
          },
        },
      },
    },
    // A query parameter that is an object: no method.
    '/search': {
      get: {
        tags: ['things'],
        parameters: [
          {
            name: 'filter',
            in: 'query',
            schema: {
              type: 'object',
              properties: { name: { type: 'string' } },
            },
          },
        ],
        responses: { '204': { description: 'done' } },
      },
    },
    // One response component with an inline object, in two services.
    '/a': {
      get: {
        tags: ['things'],
        responses: { '200': { $ref: '#/components/responses/Page' } },
      },
    },
    '/b': {
      get: {
        // A method of the hand-written client has this name.
        tags: ['request'],
        responses: { '200': { $ref: '#/components/responses/Page' } },
      },
    },
  },
  components: {
    responses: {
      Page: {
        description: 'A page.',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['total'],
              properties: { total: { type: 'integer' } },
            },
          },
        },
      },
    },
    schemas: {
      Thing: {
        type: 'object',
        required: ['deletedAt'],
        properties: {
          name: { type: 'string' },
          deletedAt: { type: 'string', format: 'date-time', nullable: true },
          // It can be absent, and it can be null: its default is `OMIT`.
          note: { type: 'string', nullable: true },
        },
      },
    },
  },
}
