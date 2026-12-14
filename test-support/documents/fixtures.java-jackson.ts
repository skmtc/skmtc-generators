/** A document with each kind of schema that a plain API has. */
export const fixture = {
  openapi: '3.0.3',
  info: { title: 'Java fixture', version: '0.0.1' },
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
      Metadata: {
        type: 'object',
        description: 'What a shop adds to an order.',
        additionalProperties: { type: 'string' },
      },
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
        properties: {
          kind: { type: 'string', enum: ['cat'] },
          indoor: { type: 'boolean' },
        },
      },
      Dog: {
        type: 'object',
        required: ['kind'],
        properties: { kind: { type: 'string', enum: ['dog'] } },
      },
      Pet: {
        description: 'A pet of a customer.',
        oneOf: [
          { $ref: '#/components/schemas/Cat' },
          { $ref: '#/components/schemas/Dog' },
        ],
        discriminator: { propertyName: 'kind' },
      },
      Shape: {
        description: 'A union with no discriminator.',
        oneOf: [
          { $ref: '#/components/schemas/Cat' },
          { type: 'string' },
        ],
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

/** Names that the generated code reads itself, and each kind of declaration. */
export const namesFixture = {
  openapi: '3.0.3',
  info: { title: 'Names fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      // A generated file reads a type of Java or of Jackson by each of these names.
      List: { type: 'object', properties: { ok: { type: 'boolean' } } },
      String: { type: 'string' },
      Object: { type: 'object' },
      JsonNode: { type: 'array', items: { $ref: '#/components/schemas/List' } },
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
      // A record holds a reference, so it can refer to itself.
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
          // Required, and `null` is a value: it is written as `null`.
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
          list: { $ref: '#/components/schemas/List' },
          text: { $ref: '#/components/schemas/String' },
          names: {
            type: 'array',
            items: { $ref: '#/components/schemas/String' },
          },
          id: { type: 'string', format: 'uuid' },
        },
      },
    },
  },
}

/** Text that Java reads as code when it is written into a file as it is. */
export const textFixture = {
  openapi: '3.0.3',
  info: { title: 'Text fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Path: {
        type: 'object',
        // The end of a comment, a tag, a Unicode escape with no code, and HTML.
        description:
          'Ends */ here.\n\n@deprecated in C:\\users, <b>bold</b> & more.',
        required: ['class'],
        properties: {
          class: { type: 'string', description: 'A reserved word. */' },
          hashCode: { type: 'string' },
          'to-string': { type: 'string' },
          'quote"d\\key': { type: 'string' },
          '': { type: 'string' },
        },
      },
      Sign: {
        type: 'string',
        description: 'The signs of a value.',
        enum: [
          'a "b"',
          'back\\slash',
          '\\u0041',
          'line\nbreak',
          '\uFEFFmark',
          'class',
          'CLASS',
        ],
      },
    },
  },
}

/**
 * Inline schemas beside a model and a Java type of the same name, enums of
 * one value, and a property named as the map of `additionalProperties`.
 */
export const clashFixture = {
  openapi: '3.0.3',
  info: { title: 'Clash fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Order: {
        type: 'object',
        properties: {
          gift: { type: 'object', properties: { wrap: { type: 'boolean' } } },
          saved: { $ref: '#/components/schemas/Gift' },
          list: { type: 'object', properties: { a: { type: 'string' } } },
          order: { type: 'string', enum: ['asc'] },
          ship_to: { type: 'string', enum: ['home'] },
          shipTo: { type: 'string', enum: ['work'] },
        },
      },
      Gift: { type: 'object', properties: { code: { type: 'string' } } },
      Bag: {
        type: 'object',
        properties: { additionalProperties: { type: 'string' } },
        additionalProperties: true,
      },
    },
  },
}

/** A member of a union, with its one value of the discriminator `type`. */
const toMember = (...values: string[]) => ({
  type: 'object',
  required: ['type'],
  properties: { type: { type: 'string', enum: values } },
})

/** A member with one value for `type` and one for `tone`: each can be the discriminator. */
const toToned = (type: string, tone: string) => ({
  type: 'object',
  required: ['type', 'tone'],
  properties: {
    type: { type: 'string', enum: [type] },
    tone: { type: 'string', enum: [tone] },
  },
})

/** Unions with a discriminator that are sealed, and that are not. */
export const unionFixture = {
  openapi: '3.0.3',
  info: { title: 'Union fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      Circle: toMember('circle'),
      Square: toMember('square'),
      Oval: toMember('oval'),
      Blob: toMember('blob', 'drop'),
      Shape: {
        oneOf: [
          { $ref: '#/components/schemas/Circle' },
          { $ref: '#/components/schemas/Square' },
        ],
        discriminator: { propertyName: 'type' },
      },
      Round: {
        oneOf: [
          { $ref: '#/components/schemas/Circle' },
          { $ref: '#/components/schemas/Oval' },
        ],
        discriminator: { propertyName: 'type' },
      },
      Inline: {
        oneOf: [{ $ref: '#/components/schemas/Oval' }, toMember('line')],
        discriminator: { propertyName: 'type' },
      },
      TwoValues: {
        oneOf: [
          { $ref: '#/components/schemas/Oval' },
          { $ref: '#/components/schemas/Blob' },
        ],
        discriminator: { propertyName: 'type' },
      },
      // `Warm` is in two unions, and each has a discriminator of its own.
      Warm: toToned('warm', 'high'),
      Cold: toToned('cold', 'low'),
      ByType: {
        oneOf: [
          { $ref: '#/components/schemas/Warm' },
          { $ref: '#/components/schemas/Square' },
        ],
        discriminator: { propertyName: 'type' },
      },
      ByTone: {
        oneOf: [
          { $ref: '#/components/schemas/Warm' },
          { $ref: '#/components/schemas/Cold' },
        ],
        discriminator: { propertyName: 'tone' },
      },
      Canvas: {
        type: 'object',
        properties: {
          shape: { $ref: '#/components/schemas/Shape' },
          other: {
            oneOf: [
              { $ref: '#/components/schemas/Oval' },
              { $ref: '#/components/schemas/Blob' },
            ],
            discriminator: { propertyName: 'type' },
          },
        },
      },
    },
  },
}
