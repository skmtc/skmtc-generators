/** A document with each kind of schema that a plain API has. */
export const fixture = {
  openapi: '3.0.3',
  info: { title: 'C# fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Order: {
        type: 'object',
        description: 'An order.',
        required: ['id', 'status', 'items', 'notes'],
        properties: {
          id: { type: 'string', description: 'The id of the order.' },
          status: { $ref: '#/components/schemas/OrderStatus' },
          items: {
            type: 'array',
            items: { $ref: '#/components/schemas/OrderItem' },
          },
          shippingAddress: { $ref: '#/components/schemas/Address' },
          billingAddress: { $ref: '#/components/schemas/Address' },
          notes: { type: 'string', nullable: true },
          placedAt: { type: 'string', format: 'date-time' },
          gift: {
            type: 'object',
            description: 'How the order is wrapped.',
            required: ['wrap'],
            properties: { wrap: { type: 'boolean' } },
          },
          labels: { type: 'object', additionalProperties: { type: 'string' } },
          payment: { $ref: '#/components/schemas/Payment' },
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
        description: 'The state of an order.',
        enum: ['pending', 'shipped', 'in_transit'],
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
      // Two records that hold each other.
      Author: {
        type: 'object',
        properties: {
          books: {
            type: 'array',
            items: { $ref: '#/components/schemas/Book' },
          },
        },
      },
      Book: {
        type: 'object',
        required: ['author'],
        properties: { author: { $ref: '#/components/schemas/Author' } },
      },
      Metadata: { type: 'object', additionalProperties: { type: 'string' } },
      Card: {
        type: 'object',
        required: ['kind'],
        properties: { kind: { type: 'string', enum: ['card'] } },
      },
      Transfer: {
        type: 'object',
        required: ['kind'],
        properties: { kind: { type: 'string', enum: ['transfer'] } },
      },
      Payment: {
        oneOf: [
          { $ref: '#/components/schemas/Card' },
          { $ref: '#/components/schemas/Transfer' },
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
        description: 'An event: a < b && List<Event>.',
        properties: {
          date: { type: 'string', format: 'date' },
          object: { type: 'string' },
          '+1': { type: 'integer' },
          '-1': { type: 'integer' },
          _id: { type: 'string' },
          id: { type: 'string' },
          // A property cannot have the name of its record, or of a
          // member that every record has.
          event: { type: 'string' },
          equals: { type: 'boolean' },
          'a "quoted" \\ key': { type: 'string' },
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
      // A property with the name that the other keys of the JSON get.
      Extras: {
        type: 'object',
        properties: { additionalProperties: { type: 'string' } },
        additionalProperties: true,
      },
      // A name of the document that is not a C# type name.
      shipping_method: {
        type: 'object',
        properties: { carrier: { type: 'string' } },
      },
      // Two values give one name, and one has no letter and no digit.
      Reaction: {
        type: 'string',
        nullable: true,
        enum: ['+1', '-1', '', 'Reaction', null],
      },
    },
  },
}

/** Each kind of declaration, and each type of a scalar. */
export const kindsFixture = {
  openapi: '3.0.3',
  info: { title: 'Kinds fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Client: { type: 'object', properties: { apiUrl: { type: 'string' } } },
      Timestamp: {
        type: 'string',
        format: 'date-time',
        description: 'A moment.',
      },
      Day: { type: 'string', format: 'date' },
      Uuid: { type: 'string', format: 'uuid' },
      Blob: { type: 'string', format: 'byte' },
      Name: { type: 'string' },
      Count: { type: 'integer', format: 'int32' },
      Total: { type: 'integer' },
      Ratio: { type: 'number', format: 'float' },
      Price: { type: 'number' },
      Flag: { type: 'boolean' },
      Tags: { type: 'array', items: { type: 'string' } },
      Clients: {
        type: 'array',
        items: { $ref: '#/components/schemas/Client' },
      },
      Names: { type: 'array', items: { $ref: '#/components/schemas/Name' } },
      // An array and a dictionary of itself.
      Tree: { type: 'array', items: { $ref: '#/components/schemas/Tree' } },
      Folders: {
        type: 'object',
        additionalProperties: { $ref: '#/components/schemas/Folders' },
      },
      Anything: {},
      Bag: { type: 'object' },
      Animal: { $ref: '#/components/schemas/Client' },
      // A component that is a component that is a component.
      Creature: { $ref: '#/components/schemas/Animal' },
      Choice: { anyOf: [{ type: 'string' }, { type: 'integer' }] },
      Holder: {
        type: 'object',
        required: ['at', 'tags', 'client', 'goneAt', 'seenAt', 'bag'],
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
          day: { type: 'string', format: 'date' },
          uuid: { type: 'string', format: 'uuid' },
          blob: { type: 'string', format: 'byte' },
          tags: { $ref: '#/components/schemas/Tags' },
          count: { $ref: '#/components/schemas/Count' },
          client: { $ref: '#/components/schemas/Client' },
          animal: { $ref: '#/components/schemas/Animal' },
          creature: { $ref: '#/components/schemas/Creature' },
          anything: { $ref: '#/components/schemas/Anything' },
          bag: { $ref: '#/components/schemas/Bag' },
          ratio: { type: 'number', format: 'float' },
          size: { type: 'integer', format: 'int32' },
          free: {},
          choice: { oneOf: [{ type: 'string' }, { type: 'integer' }] },
          kind: { type: 'string', enum: ['a', 'b'] },
          lookup: { type: 'object', additionalProperties: true },
          points: {
            type: 'array',
            items: { type: 'object', properties: { x: { type: 'number' } } },
          },
        },
      },
    },
  },
}
