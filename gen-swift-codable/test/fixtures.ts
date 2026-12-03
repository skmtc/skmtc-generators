/** A document with each kind of schema that a plain API has. */
export const fixture = {
  openapi: '3.0.3',
  info: { title: 'Swift fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Order: {
        type: 'object',
        description: 'An order.',
        required: ['id', 'status', 'items'],
        properties: {
          id: { type: 'string', description: 'The id of the order.' },
          status: { $ref: '#/components/schemas/OrderStatus' },
          items: {
            type: 'array',
            items: { $ref: '#/components/schemas/OrderItem' },
          },
          shipping_address: { $ref: '#/components/schemas/Address' },
          billingAddress: { $ref: '#/components/schemas/Address' },
          notes: { type: 'string', nullable: true },
          placedAt: { type: 'string', format: 'date-time' },
          gift: {
            type: 'object',
            description: 'How the order is wrapped.',
            required: ['wrap'],
            properties: { wrap: { type: 'boolean' } },
          },
          payment: {
            oneOf: [
              { $ref: '#/components/schemas/Card' },
              { type: 'string' },
              { type: 'integer' },
            ],
          },
          channel: { type: 'string', enum: ['web', 'store'] },
        },
      },
      OrderItem: {
        type: 'object',
        required: ['sku', 'quantity'],
        properties: {
          sku: { type: 'string' },
          quantity: { type: 'integer' },
          unitPrice: { type: 'number' },
        },
        additionalProperties: { type: 'integer' },
      },
      OrderStatus: {
        type: 'string',
        description: 'Where the order is.',
        enum: ['pending', 'in_progress', 'delivered'],
      },
      Address: {
        type: 'object',
        required: ['line1', 'line2', 'city'],
        properties: {
          line1: { type: 'string' },
          line2: { type: 'string', nullable: true },
          city: { type: 'string' },
          class: { type: 'string' },
        },
      },
      Card: {
        type: 'object',
        required: ['last4'],
        properties: { last4: { type: 'string' } },
      },
      Category: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          parent: { $ref: '#/components/schemas/Category' },
          children: {
            type: 'array',
            items: { $ref: '#/components/schemas/Category' },
          },
        },
      },
      Metadata: { type: 'object', additionalProperties: { type: 'string' } },
      Employee: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          team: { $ref: '#/components/schemas/Team' },
        },
      },
      Team: {
        type: 'object',
        required: ['members'],
        properties: {
          members: {
            type: 'array',
            items: { $ref: '#/components/schemas/Employee' },
          },
        },
      },
      Cat: {
        type: 'object',
        required: ['kind'],
        properties: { kind: { type: 'string', enum: ['cat'] } },
      },
      Dog: {
        type: 'object',
        required: ['kind'],
        properties: { kind: { type: 'string', enum: ['dog'] } },
      },
      Pet: {
        description: 'A cat or a dog.',
        oneOf: [
          { $ref: '#/components/schemas/Cat' },
          { $ref: '#/components/schemas/Dog' },
        ],
        discriminator: { propertyName: 'kind' },
      },
    },
  },
}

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
          self: { type: 'string' },
          default: { type: 'boolean' },
          init: { type: 'string' },
          hashValue: { type: 'integer' },
          'say "hi"': { type: 'string' },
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
      // A union that has itself in one of its members.
      Expression: {
        oneOf: [
          { type: 'number' },
          { $ref: '#/components/schemas/Negation' },
        ],
      },
      Negation: {
        type: 'object',
        required: ['of'],
        properties: { of: { $ref: '#/components/schemas/Expression' } },
      },
      // A union that its discriminator decides, with a member that is no
      // `$ref`, and with itself in one of its members.
      Shape: {
        oneOf: [
          { $ref: '#/components/schemas/Circle' },
          {
            type: 'object',
            required: ['kind', 'side'],
            properties: {
              kind: { type: 'string', enum: ['square'] },
              side: { type: 'number' },
            },
          },
        ],
        discriminator: { propertyName: 'kind' },
      },
      Circle: {
        type: 'object',
        required: ['kind'],
        properties: {
          kind: { type: 'string', enum: ['circle'] },
          inside: { $ref: '#/components/schemas/Shape' },
        },
      },
    },
  },
}

/** Names that Swift has itself, and each kind of declaration. */
export const namesFixture = {
  openapi: '3.0.3',
  info: { title: 'Names fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      // Swift and Foundation declare a type of each of these names.
      Error: { type: 'object', properties: { message: { type: 'string' } } },
      Data: { type: 'object', properties: { api_url: { type: 'string' } } },
      // Every type has the member `Type`, and each struct declares `CodingKeys`.
      Type: { type: 'object', properties: { name: { type: 'string' } } },
      CodingKeys: { type: 'object', properties: { key: { type: 'string' } } },
      Timestamp: { type: 'string', format: 'date-time' },
      Blob: { type: 'string', format: 'byte' },
      Count: { type: 'integer', format: 'int32' },
      Total: { type: 'integer', format: 'int64' },
      Tags: { type: 'array', items: { type: 'string' } },
      Anything: {},
      Settings: { type: 'object' },
      Animal: { $ref: '#/components/schemas/Data' },
      Creature: { $ref: '#/components/schemas/Animal' },
      // A value with no letter and no digit gives no name of its own.
      Reaction: {
        type: 'string',
        nullable: true,
        enum: ['+1', '-1', '', '=', 'default', 'self', '+1', null],
      },
      // A struct cannot hold itself: the reference is held outside it.
      Node: {
        type: 'object',
        required: ['next'],
        properties: { next: { $ref: '#/components/schemas/Node' } },
      },
      Holder: {
        type: 'object',
        required: ['at', 'tags', 'data', 'goneAt', 'seenAt'],
        properties: {
          at: { $ref: '#/components/schemas/Timestamp' },
          maybeAt: { $ref: '#/components/schemas/Timestamp' },
          goneAt: {
            allOf: [{ $ref: '#/components/schemas/Timestamp' }],
            nullable: true,
          },
          seenAt: { type: 'string', format: 'date-time', nullable: true },
          stamps: {
            type: 'array',
            items: { type: 'string', format: 'date-time', nullable: true },
          },
          tags: { $ref: '#/components/schemas/Tags' },
          count: { $ref: '#/components/schemas/Count' },
          data: { $ref: '#/components/schemas/Data' },
          error: { $ref: '#/components/schemas/Error' },
          type: { $ref: '#/components/schemas/Type' },
          keys: { $ref: '#/components/schemas/CodingKeys' },
          anything: { $ref: '#/components/schemas/Anything' },
          settings: { $ref: '#/components/schemas/Settings' },
          ratio: { type: 'number', format: 'float' },
          scores: { type: 'object', additionalProperties: { type: 'number' } },
          extra: { type: 'object', additionalProperties: true },
          loose: { type: 'object', additionalProperties: {} },
        },
      },
    },
  },
}
