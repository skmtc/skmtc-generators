const pet = {
  description: 'a pet',
  content: {
    'application/json': { schema: { $ref: '#/components/schemas/Pet' } },
  },
}

const empty = { description: 'no body' }

/**
 * A document with each way to give a success response: a status with a
 * body, a status with none, both in one operation, the range `2XX`, and
 * `default`.
 */
export const responses = {
  openapi: '3.0.3',
  info: { title: 'Responses', version: '1.0.0' },
  paths: {
    '/both': {
      get: { tags: ['things'], responses: { '200': pet, '204': empty } },
    },
    '/created': {
      post: { tags: ['things'], responses: { '201': pet } },
    },
    '/gone': {
      delete: { tags: ['things'], responses: { '204': empty } },
    },
    '/range': {
      get: { tags: ['things'], responses: { '2XX': pet } },
    },
    '/range-empty': {
      get: { tags: ['things'], responses: { '200': pet, '2XX': empty } },
    },
    '/empty-range': {
      get: { tags: ['things'], responses: { '204': empty, '2XX': pet } },
    },
    '/first-empty': {
      get: { tags: ['things'], responses: { '200': empty, '201': pet } },
    },
    '/swapped': {
      get: { tags: ['things'], responses: { '201': empty, '204': pet } },
    },
    '/default': {
      get: { tags: ['things'], responses: { default: pet } },
    },
    '/default-other': {
      get: { tags: ['things'], responses: { '200': pet, default: empty } },
    },
    '/note': {
      get: {
        tags: ['things'],
        responses: {
          '200': {
            description: 'a note, or null',
            content: {
              'application/json': {
                schema: { type: 'string', nullable: true },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Pet: {
        type: 'object',
        required: ['name'],
        properties: { name: { type: 'string' } },
      },
    },
  },
}
