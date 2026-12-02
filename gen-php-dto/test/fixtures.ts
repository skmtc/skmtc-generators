/** A document with each kind of schema that a plain API has. */
export const fixture = {
  openapi: '3.0.3',
  info: { title: 'PHP fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Order: {
        type: 'object',
        description: 'An order.',
        required: ['id', 'status', 'items', 'total', 'coupon'],
        properties: {
          id: { type: 'string', description: 'The id of the order.' },
          status: { $ref: '#/components/schemas/OrderStatus' },
          items: {
            type: 'array',
            items: { $ref: '#/components/schemas/OrderItem' },
          },
          total: { type: 'number', format: 'double' },
          coupon: { type: 'string', nullable: true },
          shippingAddress: { $ref: '#/components/schemas/Address' },
          billingAddress: { $ref: '#/components/schemas/Address' },
          notes: { type: 'string', nullable: true },
          placedAt: { type: 'string', format: 'date-time' },
          tags: { $ref: '#/components/schemas/Tags' },
          metadata: { $ref: '#/components/schemas/Metadata' },
          history: {
            type: 'array',
            description: 'Each status that the order had.',
            items: { $ref: '#/components/schemas/OrderStatus' },
          },
          gift: {
            type: 'object',
            required: ['wrap'],
            properties: {
              wrap: { type: 'boolean' },
              message: { type: 'string' },
            },
          },
          payment: { $ref: '#/components/schemas/Payment' },
          extra: {},
        },
      },
      OrderItem: {
        type: 'object',
        required: ['sku', 'quantity'],
        properties: {
          sku: { type: 'string' },
          quantity: { type: 'integer', format: 'int32' },
          'unit-price': { type: 'number' },
        },
        additionalProperties: { type: 'integer' },
      },
      OrderStatus: {
        type: 'string',
        description: 'The state of an order.',
        enum: ['pending', 'in_transit', 'delivered'],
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
      Employee: {
        type: 'object',
        required: ['name', 'team'],
        properties: {
          name: { type: 'string' },
          team: { $ref: '#/components/schemas/Team' },
        },
      },
      Team: {
        type: 'object',
        properties: {
          members: {
            type: 'array',
            items: { $ref: '#/components/schemas/Employee' },
          },
          byRole: {
            type: 'object',
            additionalProperties: {
              type: 'array',
              items: { $ref: '#/components/schemas/Employee' },
            },
          },
        },
      },
      Card: {
        type: 'object',
        required: ['kind', 'last4'],
        properties: { kind: { type: 'string' }, last4: { type: 'string' } },
      },
      Transfer: {
        type: 'object',
        required: ['kind', 'iban'],
        properties: { kind: { type: 'string' }, iban: { type: 'string' } },
      },
      Payment: {
        oneOf: [
          { $ref: '#/components/schemas/Card' },
          { $ref: '#/components/schemas/Transfer' },
        ],
        discriminator: { propertyName: 'kind' },
      },
      // These three, and the union above, have no PHP declaration: a
      // reference to one writes its type.
      Tags: { type: 'array', items: { type: 'string' } },
      Metadata: { type: 'object', additionalProperties: { type: 'string' } },
      Count: { type: 'integer' },
      // A component that is a `$ref` is a class with the properties of its target.
      Alias: { $ref: '#/components/schemas/Address' },
    },
  },
}

/** Names that PHP cannot write as they are, and values that need care in a string. */
export const namesFixture = {
  openapi: '3.0.3',
  info: { title: 'PHP names fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      // A keyword, a type of PHP, and a class that the generated files use.
      list: { type: 'object', properties: { id: { type: 'string' } } },
      String: { type: 'object', properties: { id: { type: 'string' } } },
      JsonSerializable: {
        type: 'object',
        properties: { id: { type: 'string' } },
      },
      '2fa-method': {
        type: 'string',
        enum: [
          'sms',
          'class',
          '2fa',
          '',
          '+',
          '-',
          "it's",
          'a\\b',
          '$name',
          'in-transit',
          'in_transit',
        ],
      },
      // A component that says `nullable` itself, and one with no declaration.
      Maybe: {
        type: 'object',
        nullable: true,
        properties: { id: { type: 'string' } },
      },
      Slug: { type: 'string' },
      Shape: {
        type: 'object',
        description: 'A shape.\n\nIts comment ends here: */',
        required: ['user-id', 'this', 'maybe', 'created'],
        properties: {
          'user-id': { type: 'string' },
          user_id: { type: 'string' },
          this: { type: 'string' },
          '2nd': { type: 'string' },
          "it's": { type: 'string' },
          $ref: { type: 'string' },
          list: { $ref: '#/components/schemas/list' },
          type: { $ref: '#/components/schemas/String' },
          serializable: { $ref: '#/components/schemas/JsonSerializable' },
          method: { $ref: '#/components/schemas/2fa-method' },
          alias: { $ref: '#/components/schemas/Alias' },
          maybe: { $ref: '#/components/schemas/Maybe' },
          slug: { $ref: '#/components/schemas/Slug' },
          created: { type: 'string', readOnly: true },
          aliases: {
            type: 'array',
            items: { $ref: '#/components/schemas/Alias' },
          },
          matrix: {
            type: 'array',
            items: {
              type: 'array',
              items: { $ref: '#/components/schemas/list' },
            },
          },
          nullableItems: {
            type: 'array',
            items: { type: 'string', nullable: true },
          },
          anything: { type: 'object' },
          free: { type: 'object', additionalProperties: true },
          nested: {
            type: 'object',
            properties: {
              deep: {
                type: 'object',
                properties: { leaf: { type: 'boolean' } },
              },
            },
          },
        },
      },
      Alias: { $ref: '#/components/schemas/list' },
    },
  },
}
