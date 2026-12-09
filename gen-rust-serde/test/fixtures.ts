/** A document with each kind of schema that a plain API has. */
export const fixture = {
  openapi: '3.0.3',
  info: { title: 'Rust fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Order: {
        type: 'object',
        description: 'An order.',
        required: ['id', 'status', 'items', 'total'],
        properties: {
          id: { type: 'string', description: 'The id of the order.' },
          status: { $ref: '#/components/schemas/OrderStatus' },
          items: {
            type: 'array',
            items: { $ref: '#/components/schemas/OrderItem' },
          },
          total: { type: 'number' },
          shippingAddress: { $ref: '#/components/schemas/Address' },
          billingAddress: { $ref: '#/components/schemas/Address' },
          notes: { type: 'string', nullable: true },
          placedAt: { type: 'string', format: 'date-time' },
          gift: {
            type: 'object',
            required: ['wrap'],
            properties: { wrap: { type: 'boolean' } },
          },
          priority: { type: 'string', enum: ['low', 'high'] },
          labels: { type: 'object', additionalProperties: { type: 'string' } },
        },
      },
      OrderItem: {
        type: 'object',
        required: ['sku', 'quantity'],
        properties: {
          sku: { type: 'string' },
          quantity: { type: 'integer', format: 'int32' },
          unitPrice: { type: 'number', format: 'float' },
        },
        additionalProperties: { type: 'integer' },
      },
      OrderStatus: {
        type: 'string',
        description: 'The state of an order.',
        enum: ['pending', 'in-transit', 'delivered'],
      },
      Address: {
        type: 'object',
        required: ['line1', 'line2', 'city'],
        properties: {
          line1: { type: 'string' },
          line2: { type: 'string', nullable: true },
          city: { type: 'string' },
          type: { type: 'string' },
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
        description: 'An event.\n\n    Indented text is not Rust code.',
        properties: {
          'user-id': { type: 'string' },
          user_id: { type: 'string' },
          '+1': { type: 'integer' },
          '-1': { type: 'integer' },
          self: { type: 'string' },
          match: { type: 'string' },
          '2fa': { type: 'boolean' },
          'quote"d': { type: 'string' },
          additional_properties: { type: 'string' },
        },
        additionalProperties: true,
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
      // An inline union, with members that are not components. The parser
      // makes the union and each object member a model of its own.
      Reading: {
        type: 'object',
        required: ['value'],
        properties: {
          value: {
            anyOf: [
              { type: 'string' },
              { type: 'number' },
              { type: 'array', items: { type: 'string' } },
              { type: 'object', properties: { unit: { type: 'string' } } },
              { type: 'object', properties: { scale: { type: 'integer' } } },
            ],
          },
        },
      },
      // A union that holds itself through a member.
      Expression: {
        oneOf: [
          { type: 'string' },
          { $ref: '#/components/schemas/Negation' },
        ],
      },
      Negation: {
        type: 'object',
        required: ['of'],
        properties: { of: { $ref: '#/components/schemas/Expression' } },
      },
      // A struct that holds itself through an inline object and a map. The
      // parser makes each of them a model of its own.
      Folder: {
        type: 'object',
        properties: {
          link: {
            type: 'object',
            properties: { target: { $ref: '#/components/schemas/Folder' } },
          },
          byName: {
            type: 'object',
            additionalProperties: { $ref: '#/components/schemas/Folder' },
          },
        },
      },
    },
  },
}

/** Names that generated code reads itself, and each kind of declaration. */
export const namesFixture = {
  openapi: '3.0.3',
  info: { title: 'Names fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      // A script with no case gives one name to the type and to its module.
      '参数不正确': { type: 'object', properties: { '原因': { type: 'string' } } },
      // A discriminator that is a plain string in each member: any member
      // takes any value, so only the property says which member it is.
      Circle: {
        type: 'object',
        required: ['shape'],
        properties: { shape: { type: 'string' }, radius: { type: 'number' } },
      },
      Square: {
        type: 'object',
        required: ['shape'],
        properties: { shape: { type: 'string' }, side: { type: 'number' } },
      },
      Shape: {
        oneOf: [
          { $ref: '#/components/schemas/Circle' },
          { $ref: '#/components/schemas/Square' },
        ],
        discriminator: {
          propertyName: 'shape',
          mapping: {
            round: '#/components/schemas/Circle',
            box: '#/components/schemas/Square',
            cube: '#/components/schemas/Square',
          },
        },
      },
      // An inline member. The parser makes it a model of its own, so the
      // name of that model is its value of the discriminator, and its type
      // (`object`) is not. The description has a code block with no
      // language, which `cargo test` would compile as Rust.
      Figure: {
        description: 'A figure. Example:\n```\n{"shape": "Square"}\n```',
        oneOf: [
          {
            type: 'object',
            required: ['shape'],
            properties: { shape: { type: 'string' }, points: { type: 'integer' } },
          },
          { $ref: '#/components/schemas/Square' },
        ],
        discriminator: { propertyName: 'shape' },
      },
      // Two inline members with the same properties. Each allows one value
      // for the discriminator, and that value names it: the name that the
      // parser gives a member is not in any JSON.
      Reptile: {
        oneOf: [
          {
            type: 'object',
            required: ['kind'],
            properties: { kind: { type: 'string', enum: ['snake'] }, length: { type: 'number' } },
          },
          {
            type: 'object',
            required: ['kind'],
            properties: { kind: { type: 'string', enum: ['lizard'] }, length: { type: 'number' } },
          },
        ],
        discriminator: { propertyName: 'kind' },
      },
      // No `discriminator`. The two members have the same properties, and
      // each allows one value for `kind`.
      Car: {
        type: 'object',
        required: ['kind', 'wheels'],
        properties: { kind: { type: 'string', enum: ['car'] }, wheels: { type: 'integer' } },
      },
      Bike: {
        type: 'object',
        required: ['kind', 'wheels'],
        properties: { kind: { type: 'string', enum: ['bike'] }, wheels: { type: 'integer' } },
      },
      Vehicle: {
        oneOf: [{ $ref: '#/components/schemas/Car' }, { $ref: '#/components/schemas/Bike' }],
      },
      // Two properties whose places give one name to their inline types.
      // The parser gives the two models two names.
      Message: {
        type: 'object',
        properties: {
          type: { type: 'object', properties: { code: { type: 'string' } } },
          _type: { type: 'object', properties: { label: { type: 'string' } } },
          // Two inline enums of one value whose places differ only in case,
          // so they ask for one name. Each keeps its own value.
          kind: { type: 'string', enum: ['note'] },
          Kind: { type: 'string', enum: ['memo'] },
        },
      },
      // Generated code reads a type of each of these names.
      Option: { type: 'object', properties: { label: { type: 'string' } } },
      String: { type: 'object', properties: { text: { type: 'string' } } },
      // A model can have the name of a type of serde_json or of a keyword.
      Value: { type: 'object', properties: { amount: { type: 'number' } } },
      Type: { type: 'object', properties: { name: { type: 'string' } } },
      Mod: { type: 'object', properties: { name: { type: 'string' } } },
      Timestamp: { type: 'string', format: 'date-time' },
      Count: { type: 'integer', format: 'int32' },
      Ratio: { type: 'number', nullable: true },
      Flag: { type: 'boolean' },
      Tags: { type: 'array', items: { type: 'string' } },
      Anything: {},
      Empty: { type: 'object' },
      Animal: { $ref: '#/components/schemas/Value' },
      Creature: { $ref: '#/components/schemas/Animal' },
      // A value with no letter and no digit gives no name of its own.
      Reaction: {
        type: 'string',
        nullable: true,
        enum: ['+1', '-1', '', '=', 'Self', null],
      },
      // An enum with no string is not a Rust enum.
      Nothing: { type: 'string', nullable: true, enum: [null] },
      // A struct cannot hold itself: the reference must be a Box.
      Node: {
        type: 'object',
        required: ['next'],
        properties: { next: { $ref: '#/components/schemas/Node' } },
      },
      Holder: {
        type: 'object',
        required: ['at', 'tags', 'option', 'goneAt', 'seenAt', 'anything'],
        properties: {
          at: { $ref: '#/components/schemas/Timestamp' },
          maybeAt: { $ref: '#/components/schemas/Timestamp' },
          // Required, and `null` is a value: an Option that is written.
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
          ratio: { $ref: '#/components/schemas/Ratio' },
          flag: { $ref: '#/components/schemas/Flag' },
          option: { $ref: '#/components/schemas/Option' },
          string: { $ref: '#/components/schemas/String' },
          value: { $ref: '#/components/schemas/Value' },
          type: { $ref: '#/components/schemas/Type' },
          mod: { $ref: '#/components/schemas/Mod' },
          animal: { $ref: '#/components/schemas/Creature' },
          anything: { $ref: '#/components/schemas/Anything' },
          empty: { $ref: '#/components/schemas/Empty' },
          reaction: { $ref: '#/components/schemas/Reaction' },
          raw: {},
        },
      },
    },
  },
}
