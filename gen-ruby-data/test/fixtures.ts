/** A document with each kind of schema that a plain API has. */
export const fixture = {
  openapi: '3.0.3',
  info: { title: 'Ruby fixture', version: '0.0.1' },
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

/** Each kind of model: those that Ruby declares, and those that it has no name for. */
export const namesFixture = {
  openapi: '3.0.3',
  info: { title: 'Names fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Response: { type: 'object', properties: { ok: { type: 'boolean' } } },
      Client: { type: 'object', properties: { apiUrl: { type: 'string' } } },
      Timestamp: { type: 'string', format: 'date-time' },
      Blob: { type: 'string', format: 'byte' },
      Count: { type: 'integer', format: 'int32' },
      Tags: { type: 'array', items: { type: 'string' } },
      Anything: {},
      Animal: { $ref: '#/components/schemas/Client' },
      Creature: { $ref: '#/components/schemas/Animal' },
      // A value with no letter and no digit gives no name of its own.
      Reaction: {
        type: 'string',
        nullable: true,
        enum: ['+1', '-1', '', '=', null],
      },
      // A class can hold itself: the class is read when `from_hash` runs.
      Node: {
        type: 'object',
        required: ['next'],
        properties: { next: { $ref: '#/components/schemas/Node' } },
      },
      Holder: {
        type: 'object',
        required: ['at', 'tags', 'client', 'goneAt', 'seenAt'],
        properties: {
          at: { $ref: '#/components/schemas/Timestamp' },
          maybeAt: { $ref: '#/components/schemas/Timestamp' },
          // Required, and `null` is a value.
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
          maybeTags: { $ref: '#/components/schemas/Tags' },
          count: { $ref: '#/components/schemas/Count' },
          client: { $ref: '#/components/schemas/Client' },
          animal: { $ref: '#/components/schemas/Animal' },
          anything: { $ref: '#/components/schemas/Anything' },
          ratio: { type: 'number', format: 'float' },
        },
      },
    },
  },
}

/**
 * Names that Ruby and a hand-written client have themselves, and an
 * inline object with the words of a component.
 */
export const clashFixture = {
  openapi: '3.0.3',
  info: { title: 'Clash fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Error: {
        type: 'object',
        required: ['message'],
        properties: { message: { type: 'string' } },
      },
      Service: { type: 'object', properties: { name: { type: 'string' } } },
      Client: { type: 'object', properties: { name: { type: 'string' } } },
      Data: { type: 'object', properties: { id: { type: 'string' } } },
      Time: { type: 'object', properties: { zone: { type: 'string' } } },
      Date: { type: 'object', properties: { day: { type: 'integer' } } },
      File: { type: 'object', properties: { path: { type: 'string' } } },
      TransferAmount: {
        type: 'object',
        properties: { cents: { type: 'integer' } },
      },
      // An array has no class, so each class that refers to it holds the
      // class of its item.
      Legs: {
        type: 'array',
        items: { type: 'object', properties: { hop: { type: 'string' } } },
      },
      Transfer: {
        type: 'object',
        properties: {
          amount: {
            type: 'object',
            properties: {
              value: { type: 'number' },
              unit: {
                type: 'object',
                properties: { code: { type: 'string' } },
              },
            },
          },
          total: { $ref: '#/components/schemas/TransferAmount' },
          legs: { $ref: '#/components/schemas/Legs' },
          returnLegs: { $ref: '#/components/schemas/Legs' },
          at: { type: 'string', format: 'date-time' },
          on: { type: 'string', format: 'date' },
          data: { $ref: '#/components/schemas/Data' },
          time: { $ref: '#/components/schemas/Time' },
          date: { $ref: '#/components/schemas/Date' },
          file: { $ref: '#/components/schemas/File' },
          error: { $ref: '#/components/schemas/Error' },
          service: { $ref: '#/components/schemas/Service' },
          client: { $ref: '#/components/schemas/Client' },
        },
      },
    },
  },
}
