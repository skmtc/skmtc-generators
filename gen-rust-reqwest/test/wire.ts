/**
 * A document with the values whose form on the wire is not plain: an
 * array and an enum in a query, a string in a path, an optional body of
 * another JSON media type, and names that Rust writes in another way.
 */
export const wire = {
  openapi: '3.0.3',
  info: { title: 'Wire', version: '1.0.0' },
  paths: {
    '/things/{thing-name}/parts/{type}': {
      patch: {
        tags: ['things'],
        parameters: [
          {
            name: 'thing-name',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
          {
            name: 'type',
            in: 'path',
            required: true,
            schema: { $ref: '#/components/schemas/PartType' },
          },
          {
            name: 'tags',
            in: 'query',
            required: true,
            schema: { type: 'array', items: { type: 'string' } },
          },
          {
            name: 'page[size]',
            in: 'query',
            schema: { type: 'integer', format: 'int32' },
          },
          { name: 'dry_run', in: 'query', schema: { type: 'boolean' } },
          { name: 'dry-run', in: 'query', schema: { type: 'boolean' } },
          {
            name: 'sort',
            in: 'query',
            schema: { type: 'string', enum: ['name', 'created-at'] },
          },
          {
            name: 'X-Trace',
            in: 'header',
            schema: { type: 'array', items: { type: 'integer' } },
          },
        ],
        requestBody: {
          content: {
            'application/merge-patch+json': {
              schema: { $ref: '#/components/schemas/Thing' },
            },
          },
        },
        responses: {
          '200': {
            description: 'ok',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Thing' },
              },
            },
          },
        },
      },
    },
    '/things': {
      put: {
        // No tag: the service is `DefaultApi`.
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { $ref: '#/components/schemas/Thing' },
              },
            },
          },
        },
        responses: { '204': { description: 'stored' } },
      },
    },
  },
  components: {
    schemas: {
      PartType: { type: 'string', enum: ['wheel', 'door'] },
      Thing: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          size: { type: 'integer' },
        },
      },
    },
  },
}
