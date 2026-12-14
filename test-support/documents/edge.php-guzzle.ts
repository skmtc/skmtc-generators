/**
 * A document with the operations that a plain pet store does not have:
 * required and optional parameters in one method, names that PHP cannot
 * write as they are, values whose text on the wire is not their PHP text,
 * a body of another JSON type, a body that can be absent, responses that
 * are not a class, and the operations that get no method. `wire.php`
 * calls its SDK against a fake server.
 */
export const edge = {
  openapi: '3.0.3',
  info: { title: 'Edge', version: '1.0.0' },
  paths: {
    '/things/{thing-id}/parts/{part_id}': {
      patch: {
        tags: ['things'],
        parameters: [
          {
            name: 'thing-id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
          {
            name: 'part_id',
            in: 'path',
            required: true,
            schema: { type: 'array', items: { type: 'integer' } },
          },
          { name: 'dry_run', in: 'query', schema: { type: 'boolean' } },
          {
            name: 'tags',
            in: 'query',
            schema: { type: 'array', items: { type: 'string' } },
          },
          {
            name: 'version',
            in: 'query',
            required: true,
            schema: { type: 'integer' },
          },
          {
            name: 'X-Tenant',
            in: 'header',
            required: true,
            schema: { type: 'string' },
          },
          // Each of the three is a name that the method has already.
          { name: 'body', in: 'query', schema: { type: 'string' } },
          { name: 'data', in: 'query', schema: { type: 'string' } },
          { name: 'this', in: 'header', schema: { type: 'string' } },
          // Two names that give one PHP name.
          { name: 'sort-by', in: 'query', schema: { type: 'string' } },
          { name: 'sort_by', in: 'query', schema: { type: 'string' } },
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
    },
    '/things': {
      put: {
        tags: ['things'],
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
        responses: {
          '200': {
            description: 'The number of things.',
            content: { 'application/json': { schema: { type: 'integer' } } },
          },
        },
      },
      get: {
        tags: ['things'],
        responses: {
          '200': {
            description: 'The things by name.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  additionalProperties: {
                    $ref: '#/components/schemas/Thing',
                  },
                },
              },
            },
          },
        },
      },
    },
    '/things/latest': {
      get: {
        tags: ['things'],
        responses: {
          '200': {
            description: 'The latest thing, or null.',
            content: {
              'application/json': {
                schema: {
                  nullable: true,
                  allOf: [{ $ref: '#/components/schemas/Thing' }],
                },
              },
            },
          },
        },
      },
    },
    // No tag: the service is `DefaultService`.
    '/ping': {
      get: { responses: { '204': { description: 'alive' } } },
      // The client does not send HEAD: no method.
      head: { responses: { '204': { description: 'alive' } } },
    },
    '/pet-store/open': {
      post: {
        tags: ['pet-store'],
        responses: {
          '200': {
            description: 'Any value.',
            content: { 'application/json': { schema: {} } },
          },
        },
      },
    },
    // An upload is not JSON: no method.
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
      // A parameter that is an object is one pair for each property.
      get: {
        tags: ['files'],
        parameters: [
          {
            name: 'filter',
            in: 'query',
            schema: {
              type: 'object',
              properties: { name: { type: 'string' } },
            },
          },
          // A map is one pair for each key, as an object is.
          {
            name: 'meta',
            in: 'query',
            schema: {
              type: 'object',
              additionalProperties: { type: 'string' },
            },
          },
          // A map in a header has no pairs: it is its JSON.
          {
            name: 'X-Labels',
            in: 'header',
            schema: {
              type: 'object',
              additionalProperties: { type: 'string' },
            },
          },
          // An inline enum is a backed enum, sent as its value.
          {
            name: 'order',
            in: 'query',
            schema: { type: 'string', enum: ['asc', 'desc'] },
          },
        ],
        responses: { '204': { description: 'none' } },
      },
    },
  },
  components: {
    schemas: {
      Thing: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          kind: { $ref: '#/components/schemas/Kind' },
        },
      },
      Kind: { type: 'string', enum: ['small', 'large'] },
    },
  },
}
