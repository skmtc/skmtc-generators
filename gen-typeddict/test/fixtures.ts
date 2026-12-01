/** The plain document of the tests: each schema type, and each form of a key. */
export const fixture = {
  openapi: '3.0.3',
  info: { title: 'TypedDict fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Order: {
        type: 'object',
        description: 'An order.',
        required: ['id', 'status', 'items', 'reference'],
        properties: {
          id: { type: 'string', description: 'The id of the order.' },
          status: { $ref: '#/components/schemas/OrderStatus' },
          items: {
            type: 'array',
            items: { $ref: '#/components/schemas/OrderItem' },
          },
          reference: { type: 'string', nullable: true },
          shippingAddress: { $ref: '#/components/schemas/Address' },
          billingAddress: { $ref: '#/components/schemas/Address' },
          notes: { type: 'string', nullable: true },
          placedAt: { type: 'string', format: 'date-time' },
          gift: {
            type: 'object',
            required: ['wrap'],
            properties: { wrap: { type: 'boolean' } },
          },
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
        enum: ['pending', 'shipped', 'delivered'],
      },
      Address: {
        type: 'object',
        required: ['line1', 'city'],
        properties: {
          line1: { type: 'string' },
          city: { type: 'string' },
        },
      },
      Reactions: {
        type: 'object',
        required: ['+1'],
        properties: {
          '+1': { type: 'integer' },
          'first-name': { type: 'string' },
          total: { type: 'integer' },
        },
      },
      Keyworded: {
        type: 'object',
        properties: { class: { type: 'string' } },
      },
      // Keys named as types, with later keys that write the same types.
      Typed: {
        type: 'object',
        required: ['list', 'int'],
        properties: {
          list: { type: 'array', items: { type: 'string' } },
          str: { type: 'string' },
          int: { type: 'integer' },
          object: { type: 'object', additionalProperties: { type: 'integer' } },
          names: { type: 'array', items: { type: 'string' } },
          count: { type: 'integer' },
        },
      },
      // A key that Python changes in a class body.
      Mongo: {
        type: 'object',
        required: ['__v'],
        properties: { __v: { type: 'integer' }, __typename: { type: 'string' } },
      },
      // The functional form that refers to itself, with an inline object in
      // the functional form that refers to its parent.
      Node: {
        type: 'object',
        description: 'A node of a tree.',
        required: ['x-kind'],
        properties: {
          'x-kind': { type: 'string', enum: ['leaf', 'branch'], description: 'The kind of node.' },
          parent: { $ref: '#/components/schemas/Node' },
          children: { type: 'array', items: { $ref: '#/components/schemas/Node' } },
          meta: {
            type: 'object',
            required: ['x-y'],
            properties: { 'x-y': { type: 'integer' }, owner: { $ref: '#/components/schemas/Node' } },
          },
        },
      },
      // A cycle of two models in the functional form.
      Left: {
        type: 'object',
        required: ['right-side'],
        properties: { 'right-side': { $ref: '#/components/schemas/Right' } },
      },
      Right: {
        type: 'object',
        properties: { 'left-side': { $ref: '#/components/schemas/Left' }, note: { type: 'string', nullable: true } },
      },
      Level: { type: 'string', nullable: true, enum: ['low', 'high', null] },
      Anything: { type: 'object' },
      Untyped: {},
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
        required: ['owner', 'keeper'],
        properties: {
          owner: { $ref: '#/components/schemas/Owner' },
          // A reference that is nullable at the place where it is used.
          keeper: { nullable: true, allOf: [{ $ref: '#/components/schemas/Address' }] },
        },
      },
      Category: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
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
      Shape: {
        oneOf: [
          { $ref: '#/components/schemas/Address' },
          { $ref: '#/components/schemas/Metadata' },
        ],
      },
    },
  },
}

/** An allOf that keeps a reference. It has no Python form, so it stops the run. */
export const intersectionFixture = {
  openapi: '3.0.3',
  info: { title: 'Intersection fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Version: {
        type: 'object',
        properties: {
          previous: {
            allOf: [
              { $ref: '#/components/schemas/Version' },
              { type: 'object', properties: { note: { type: 'string' } } },
            ],
          },
        },
      },
    },
  },
}
