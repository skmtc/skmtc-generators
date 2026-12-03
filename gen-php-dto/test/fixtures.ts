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
          pickup: { $ref: '#/components/schemas/Alias' },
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
        // The mapping names a schema by its pointer, or by its name.
        discriminator: {
          propertyName: 'kind',
          mapping: {
            card: '#/components/schemas/Card',
            transfer: 'Transfer',
          },
        },
      },
      // These three, and the union above, have no PHP declaration: a
      // reference to one writes its type.
      Tags: { type: 'array', items: { type: 'string' } },
      Metadata: { type: 'object', additionalProperties: { type: 'string' } },
      Count: { type: 'integer' },
      // A component that is only a `$ref` has no declaration: a reference
      // to it has the type of its target.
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

/**
 * The forms that a plain API has less often: an integer enum, inline
 * enums, a map that is always there, unions, `additionalProperties` beside
 * properties, a class with no required property, and components with no
 * declaration that hold themselves.
 */
export const formsFixture = {
  openapi: '3.0.3',
  info: { title: 'PHP forms fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Level: {
        type: 'integer',
        description: 'How loud it is.',
        enum: [1, 2, -1],
      },
      Settings: {
        type: 'object',
        required: ['flags', 'level', 'nickname'],
        properties: {
          flags: { type: 'object', additionalProperties: { type: 'boolean' } },
          level: { $ref: '#/components/schemas/Level' },
          nickname: { type: 'string', nullable: true },
          mode: { type: 'string', enum: ['light', 'dark'] },
          sizes: {
            type: 'array',
            items: { type: 'integer', enum: [1, 2] },
          },
          reference: { oneOf: [{ type: 'string' }, { type: 'integer' }] },
          pet: { $ref: '#/components/schemas/Pet' },
          pets: {
            type: 'array',
            items: { $ref: '#/components/schemas/Pet' },
          },
          // No discriminator: the JSON does not say which member a value is.
          either: {
            oneOf: [
              { $ref: '#/components/schemas/Cat' },
              { $ref: '#/components/schemas/Dog' },
            ],
          },
          home: { $ref: '#/components/schemas/Home' },
          tree: { $ref: '#/components/schemas/Tree' },
          ring: { $ref: '#/components/schemas/Ring' },
        },
        additionalProperties: { type: 'integer' },
      },
      // No property is required: with none set, the JSON is `{}`.
      Preferences: {
        type: 'object',
        properties: { theme: { type: 'string' } },
      },
      // The other keys can have any value.
      Open: {
        type: 'object',
        properties: { id: { type: 'string' } },
        additionalProperties: true,
      },
      // The other keys are classes, and one property has the name of the rest.
      Bag: {
        type: 'object',
        properties: { additionalProperties: { type: 'string' } },
        additionalProperties: { $ref: '#/components/schemas/Cat' },
      },
      // Optional properties whose names are numbers.
      Ratings: {
        type: 'object',
        required: ['label'],
        properties: {
          label: { type: 'string' },
          '1': { type: 'integer' },
          '5': { type: 'integer' },
        },
      },
      // A property whose name is a number, with other keys.
      Codes: {
        type: 'object',
        required: ['200'],
        properties: {
          '200': { type: 'string' },
          '404': { type: 'string' },
        },
        additionalProperties: { type: 'string' },
      },
      Cat: {
        type: 'object',
        required: ['kind'],
        properties: { kind: { type: 'string' }, lives: { type: 'integer' } },
      },
      Dog: {
        type: 'object',
        required: ['kind'],
        properties: { kind: { type: 'string' }, trained: { type: 'boolean' } },
      },
      Pet: {
        oneOf: [
          { $ref: '#/components/schemas/Cat' },
          { $ref: '#/components/schemas/Dog' },
        ],
        discriminator: {
          propertyName: 'kind',
          mapping: { cat: '#/components/schemas/Cat', hound: 'Dog' },
        },
      },
      // Only a `$ref`: the same schema as its target.
      Home: { $ref: '#/components/schemas/Cat' },
      // An array that holds itself, and two arrays that hold each other.
      Tree: { type: 'array', items: { $ref: '#/components/schemas/Tree' } },
      Ring: { type: 'array', items: { $ref: '#/components/schemas/Chain' } },
      Chain: { type: 'array', items: { $ref: '#/components/schemas/Ring' } },
    },
  },
}
