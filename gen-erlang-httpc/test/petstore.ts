/** The document of the tests: a small pet store. */
export const petstore = {
  openapi: '3.0.3',
  info: { title: 'Pet store', version: '1.0.0' },
  tags: [{ name: 'pets', description: 'Everything about your pets.' }],
  paths: {
    '/pets': {
      get: {
        tags: ['pets'],
        summary: 'List the pets.',
        parameters: [
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
          {
            name: 'status',
            in: 'query',
            schema: { $ref: '#/components/schemas/PetStatus' },
          },
          {
            name: 'tags',
            in: 'query',
            schema: { type: 'array', items: { type: 'string' } },
          },
          { name: 'X-Request-Id', in: 'header', schema: { type: 'string' } },
        ],
        responses: {
          '200': {
            description: 'ok',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/Pet' },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ['pets'],
        summary: 'Add a pet.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/NewPet' },
            },
          },
        },
        responses: {
          '201': {
            description: 'created',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Pet' },
              },
            },
          },
        },
      },
    },
    '/pets/{petId}': {
      get: {
        tags: ['pets'],
        summary: 'Find a pet by its id.',
        parameters: [
          {
            name: 'petId',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
        ],
        responses: {
          '200': {
            description: 'ok',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Pet' },
              },
            },
          },
        },
      },
      patch: {
        tags: ['pets'],
        description: 'Change the name of a pet.',
        parameters: [
          {
            name: 'petId',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
          { name: 'dry-run', in: 'query', schema: { type: 'boolean' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/merge-patch+json': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: { name: { type: 'string' } },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'ok',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Pet' },
              },
            },
          },
        },
      },
      delete: {
        tags: ['pets'],
        parameters: [
          {
            name: 'petId',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
        ],
        responses: { '204': { description: 'gone' } },
      },
    },
    '/store/inventory': {
      get: {
        tags: ['store'],
        responses: {
          '200': {
            description: 'ok',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['total'],
                  properties: {
                    total: { type: 'integer' },
                    byStatus: {
                      type: 'object',
                      additionalProperties: { type: 'integer' },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    // An operation with no tag.
    '/health': {
      get: { responses: { '204': { description: 'ok' } } },
    },
    // An operation that the client cannot send: its body is not JSON.
    '/pets/{petId}/photo': {
      post: {
        tags: ['pets'],
        parameters: [
          {
            name: 'petId',
            in: 'path',
            required: true,
            schema: { type: 'integer' },
          },
        ],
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
        responses: { '204': { description: 'ok' } },
      },
    },
  },
  components: {
    schemas: {
      PetStatus: { type: 'string', enum: ['available', 'sold'] },
      NewPet: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          status: { $ref: '#/components/schemas/PetStatus' },
          ownerName: { type: 'string' },
        },
      },
      Pet: {
        type: 'object',
        description: 'A pet in the store.',
        required: ['id', 'name'],
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          status: { $ref: '#/components/schemas/PetStatus' },
          ownerName: { type: 'string' },
          bornAt: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
}
