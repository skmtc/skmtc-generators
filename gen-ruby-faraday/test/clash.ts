/**
 * Models with the names of the hand-written classes of the client, and
 * of the classes of Ruby that generated code reads.
 */
export const clash = {
  openapi: '3.0.3',
  info: { title: 'Clash', version: '1.0.0' },
  paths: {
    '/errors': {
      get: {
        tags: ['errors'],
        responses: {
          '200': {
            description: 'The last error.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Error' },
              },
            },
          },
        },
      },
    },
    '/services': {
      get: {
        tags: ['services'],
        responses: {
          '200': {
            description: 'Each service.',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/Service' },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ['services'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Client' },
            },
          },
        },
        responses: {
          '200': {
            description: 'When the service was made.',
            content: {
              'application/json': {
                schema: { type: 'string', format: 'date-time' },
              },
            },
          },
        },
      },
    },
    // An inline class that reads a component, beside the components
    // `Models` and `Inline`.
    '/pets': {
      post: {
        tags: ['pets'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  owner: { $ref: '#/components/schemas/Owner' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'The pet.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    owner: { $ref: '#/components/schemas/Owner' },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Error: {
        type: 'object',
        required: ['message'],
        properties: { message: { type: 'string' } },
      },
      Service: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          client: { $ref: '#/components/schemas/Client' },
        },
      },
      Client: { type: 'object', properties: { name: { type: 'string' } } },
      Time: { type: 'object', properties: { zone: { type: 'string' } } },
      Models: { type: 'object', properties: { count: { type: 'integer' } } },
      // The module of the inline classes has this name too.
      Inline: { type: 'object', properties: { x: { type: 'integer' } } },
      Owner: { type: 'object', properties: { id: { type: 'integer' } } },
    },
  },
}
