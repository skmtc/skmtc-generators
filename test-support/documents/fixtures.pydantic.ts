/** Names and facts that a plain document does not have. */
export const edgeFixture = {
  openapi: '3.0.3',
  info: { title: 'Edge fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Event: {
        type: 'object',
        properties: {
          date: { type: 'string', format: 'date' },
          object: { type: 'string' },
          '+1': { type: 'integer' },
          '-1': { type: 'integer' },
          _id: { type: 'string' },
          id: { type: 'string' },
        },
      },
      Message: {
        type: 'object',
        properties: {
          content: {
            type: 'object',
            properties: { text: { type: 'string' } },
          },
        },
      },
      User: {
        type: 'object',
        required: ['id', 'name', 'password'],
        properties: {
          id: { type: 'string', readOnly: true },
          name: { type: 'string' },
          password: { type: 'string', writeOnly: true },
        },
      },
      Owner: {
        type: 'object',
        nullable: true,
        properties: { name: { type: 'string' } },
      },
      Pet: {
        type: 'object',
        required: ['owner'],
        properties: { owner: { $ref: '#/components/schemas/Owner' } },
      },
      Field: {
        type: 'object',
        properties: { label: { type: 'string' } },
      },
      Form: {
        type: 'object',
        properties: { firstField: { $ref: '#/components/schemas/Field' } },
      },
    },
  },
}
