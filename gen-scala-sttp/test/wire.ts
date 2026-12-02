/**
 * A document with the values whose text on the wire is not the Scala
 * text, and the names that the hand-written client and a method have.
 * `WireCheck.scala` calls its SDK against a fake backend.
 */
export const wire = {
  openapi: '3.0.3',
  info: { title: 'Wire', version: '1.0.0' },
  paths: {
    '/things/{id}': {
      // A body of another JSON media type.
      patch: {
        tags: ['things'],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
          // A query parameter with the name of the path parameter.
          { name: 'id', in: 'query', schema: { type: 'string' } },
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
          // A required parameter of the method comes before one that can be absent.
          {
            name: 'kind',
            in: 'query',
            required: true,
            schema: { $ref: '#/components/schemas/Kind' },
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
          { name: 'ratio', in: 'query', schema: { type: 'number' } },
          // The names that a method reads, and a keyword.
          { name: 'body', in: 'query', schema: { type: 'string' } },
          { name: 'client', in: 'query', schema: { type: 'string' } },
          { name: 'type', in: 'query', schema: { type: 'string' } },
          {
            name: 'X-Since',
            in: 'header',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'X-Names',
            in: 'header',
            schema: { type: 'array', items: { type: 'string' } },
          },
        ],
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
    '/patches': {
      // A body that can be absent.
      patch: {
        tags: ['things'],
        requestBody: {
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Thing' },
            },
          },
        },
        responses: { '204': { description: 'done' } },
      },
    },
    // A tag with the name of a member of the client.
    '/requests': {
      get: {
        tags: ['reports'],
        responses: { '204': { description: 'done' } },
      },
    },
  },
  components: {
    schemas: {
      Kind: { type: 'string', enum: ['big', 'small'] },
      Thing: {
        type: 'object',
        required: ['name'],
        properties: { name: { type: 'string' } },
      },
    },
  },
}
