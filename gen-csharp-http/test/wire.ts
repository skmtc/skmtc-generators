/**
 * A document for the form of each value in a request: a date, an enum and
 * an array in the path, the query and a header, a body that can be
 * absent, a body of another JSON media type, a JSON media type with a
 * parameter, and names that C# cannot
 * take as they are.
 */
export const wire = {
  openapi: '3.0.3',
  info: { title: 'Wire', version: '1.0.0' },
  paths: {
    '/things/{at}/{ids}': {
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
            schema: { type: 'array', items: { type: 'integer' } },
          },
          {
            name: 'kind',
            in: 'query',
            schema: { $ref: '#/components/schemas/ThingKind' },
          },
          {
            name: 'tags',
            in: 'query',
            required: true,
            schema: { type: 'array', items: { type: 'string' } },
          },
          {
            name: 'since',
            in: 'query',
            schema: { type: 'string', format: 'date' },
          },
          { name: 'class', in: 'query', schema: { type: 'string' } },
          { name: 'ratio', in: 'query', schema: { type: 'number' } },
          { name: 'active', in: 'query', schema: { type: 'boolean' } },
          {
            name: 'X-Trace',
            in: 'header',
            schema: { type: 'array', items: { type: 'string' } },
          },
          { name: 'x_trace', in: 'header', schema: { type: 'string' } },
          { name: 'request', in: 'header', schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'ok',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/Thing' },
                },
              },
            },
          },
        },
      },
    },
    '/things': {
      post: {
        tags: ['things'],
        requestBody: {
          required: true,
          content: {
            'application/json; charset=utf-8': {
              schema: { $ref: '#/components/schemas/Thing' },
            },
          },
        },
        responses: { '204': { description: 'made' } },
      },
    },
    '/things/{id}': {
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
          content: {
            'application/merge-patch+json': {
              schema: { $ref: '#/components/schemas/Thing' },
            },
          },
        },
        responses: { '204': { description: 'changed' } },
      },
      put: {
        tags: ['things'],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
          { name: 'dry-run', in: 'query', schema: { type: 'boolean' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'array', items: { type: 'string' } },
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
                  additionalProperties: { type: 'integer' },
                },
              },
            },
          },
        },
      },
    },
    '/things/count': {
      get: {
        tags: ['things'],
        responses: {
          '200': {
            description: 'ok',
            content: { 'application/json': { schema: { type: 'integer' } } },
          },
        },
      },
    },
    '/status': {
      get: {
        tags: ['service status'],
        responses: { '204': { description: 'up' } },
      },
    },
  },
  components: {
    schemas: {
      ThingKind: { type: 'string', enum: ['in_stock', 'sold-out'] },
      Thing: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          kind: { $ref: '#/components/schemas/ThingKind' },
        },
      },
    },
  },
}
