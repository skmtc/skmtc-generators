/** A document with each kind of schema that a plain API has. */
export const fixture = {
  openapi: '3.0.3',
  info: { title: 'Erlang fixture', version: '0.0.1' },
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
          tags: { type: 'array', items: { type: 'string' } },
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
          quantity: { type: 'integer', format: 'int32' },
          unitPrice: { type: 'number', format: 'double' },
        },
        additionalProperties: { type: 'integer' },
      },
      OrderStatus: {
        type: 'string',
        description: 'Where an order is.',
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
        oneOf: [
          { $ref: '#/components/schemas/Cat' },
          { $ref: '#/components/schemas/Dog' },
        ],
        discriminator: { propertyName: 'kind' },
      },
      Owner: {
        type: 'object',
        properties: {
          pet: { $ref: '#/components/schemas/Pet' },
          contact: { anyOf: [{ type: 'string' }, { type: 'integer' }] },
        },
      },
      // A union whose discriminator says which value is which member.
      Animal: {
        oneOf: [
          { $ref: '#/components/schemas/Cat' },
          { $ref: '#/components/schemas/Dog' },
        ],
        discriminator: {
          propertyName: 'kind',
          mapping: {
            cat: '#/components/schemas/Cat',
            dog: '#/components/schemas/Dog',
            puppy: 'Dog',
          },
        },
      },
      Shelter: {
        type: 'object',
        properties: {
          animals: {
            type: 'array',
            items: { $ref: '#/components/schemas/Animal' },
          },
          mascot: {
            nullable: true,
            oneOf: [
              { $ref: '#/components/schemas/Cat' },
              { $ref: '#/components/schemas/Dog' },
            ],
            discriminator: {
              propertyName: 'kind',
              mapping: { cat: 'Cat', dog: 'Dog' },
            },
          },
        },
      },
      // A mapping that names no member: the union is read as one with no mapping.
      Stray: {
        oneOf: [
          { $ref: '#/components/schemas/Cat' },
          { type: 'object', properties: { kind: { type: 'string' } } },
        ],
        discriminator: {
          propertyName: 'kind',
          mapping: { fish: '#/components/schemas/Fish' },
        },
      },
      // A mapping that names only some members: by OpenAPI, `Dog` is the
      // value of the member that the mapping does not name.
      Litter: {
        oneOf: [
          { $ref: '#/components/schemas/Cat' },
          { $ref: '#/components/schemas/Dog' },
        ],
        discriminator: {
          propertyName: 'kind',
          mapping: { cat: '#/components/schemas/Cat' },
        },
      },
      // An object with no property, and `false` for the other keys.
      Closed: { type: 'object', additionalProperties: false },
      Sealed: {
        type: 'object',
        properties: { id: { type: 'string' } },
        additionalProperties: false,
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
      // Keys that are not plain atoms, and a key that is a reserved word.
      Event: {
        type: 'object',
        properties: {
          'in-progress': { type: 'boolean' },
          '+1': { type: 'integer' },
          end: { type: 'string' },
          Type: { type: 'string' },
          "it's": { type: 'string' },
          名前: { type: 'string' },
          'a"b': { type: 'string' },
        },
      },
      // An object in an object in an array: each level has its own variables.
      Message: {
        type: 'object',
        properties: {
          parts: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                content: {
                  type: 'object',
                  properties: {
                    text: { type: 'string' },
                    author: { $ref: '#/components/schemas/User' },
                  },
                  additionalProperties: { $ref: '#/components/schemas/User' },
                },
              },
            },
          },
          grid: {
            type: 'array',
            items: {
              type: 'array',
              items: { $ref: '#/components/schemas/User' },
            },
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
      // A component that says `nullable` itself.
      Owner: {
        type: 'object',
        nullable: true,
        properties: { name: { type: 'string' } },
      },
      Holder: {
        type: 'object',
        required: ['owner'],
        properties: {
          owner: { $ref: '#/components/schemas/Owner' },
          owners: {
            type: 'array',
            nullable: true,
            items: { $ref: '#/components/schemas/Owner' },
          },
          names: { type: 'array', nullable: true, items: { type: 'string' } },
          size: { type: 'string', enum: ['small', 'large'], nullable: true },
          level: { type: 'integer', enum: [1, 2, 3] },
          usersById: {
            type: 'object',
            additionalProperties: { $ref: '#/components/schemas/User' },
          },
          usersByGroup: {
            type: 'object',
            additionalProperties: {
              type: 'object',
              additionalProperties: { $ref: '#/components/schemas/User' },
            },
          },
          anything: {},
          free: { type: 'object' },
          open: { type: 'object', additionalProperties: true },
        },
      },
      // Each kind of schema as a component of its own.
      Timestamp: { type: 'string', format: 'date-time' },
      Count: { type: 'integer', format: 'int64' },
      Ratio: { type: 'number', format: 'float' },
      Flag: { type: 'boolean' },
      Tags: { type: 'array', items: { type: 'string' } },
      Users: { type: 'array', items: { $ref: '#/components/schemas/User' } },
      Anything: {},
      Animal: { $ref: '#/components/schemas/User' },
      Reaction: {
        type: 'string',
        nullable: true,
        enum: ['+1', '-1', '', 'end', null],
      },
      // Values that are not safe as atoms: `json:encode/1` writes the atoms
      // `true`, `false` and `null` as JSON of another type, and an atom
      // holds 255 characters. And a value that the enum has twice.
      Answer: {
        type: 'string',
        enum: ['yes', 'no', 'true', 'false', 'null', 'yes', 'x'.repeat(300)],
      },
      // Names that are not module names as they are.
      '2fa': { type: 'object', properties: { code: { type: 'string' } } },
      'HTTP-Response': {
        type: 'object',
        properties: { ok: { type: 'boolean' } },
      },
      Lists: { type: 'array', items: { $ref: '#/components/schemas/2fa' } },
      // A model that is a list of itself.
      Tree: { type: 'array', items: { $ref: '#/components/schemas/Tree' } },
    },
  },
}
