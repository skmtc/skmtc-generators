/**
 * A document where a Python name is the name on the wire of something
 * else: two parameters, and two properties of a response.
 */
export const names = {
  openapi: '3.0.3',
  info: { title: 'Names', version: '1.0.0' },
  paths: {
    '/things/{user-id}': {
      get: {
        tags: ['things'],
        parameters: [
          { name: 'user-id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'user_id', in: 'query', schema: { type: 'integer' } },
          { name: 'X-Trace', in: 'header', schema: { type: 'string' } },
          { name: 'x_trace', in: 'query', schema: { type: 'string' } },
          // Two parameters named `id` on the wire, and one named as the
          // number that the second of them would get.
          { name: 'id', in: 'query', schema: { type: 'string' } },
          { name: 'id', in: 'header', schema: { type: 'string' } },
          { name: 'id_2', in: 'query', schema: { type: 'string' } },
          // A name that each method has already, and its number.
          { name: 'body', in: 'query', schema: { type: 'string' } },
          { name: 'body_2', in: 'query', schema: { type: 'string' } },
          // One reference two times, and two parameters of one place and
          // name: a request has one value for each.
          { $ref: '#/components/parameters/Limit' },
          { $ref: '#/components/parameters/Limit' },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
        ],
        responses: {
          '200': {
            description: 'a thing',
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/Thing' } },
            },
          },
        },
      },
    },
  },
  components: {
    parameters: {
      Limit: { name: 'limit', in: 'query', schema: { type: 'integer' } },
    },
    schemas: {
      Thing: {
        type: 'object',
        properties: {
          '@id': { type: 'string' },
          id: { type: 'string' },
          shipTo: { type: 'string' },
          child: { $ref: '#/components/schemas/Thing' },
        },
      },
    },
  },
}
