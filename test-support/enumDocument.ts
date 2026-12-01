type EnumSchema = {
  type: 'boolean' | 'integer' | 'number' | 'string'
  values: unknown[]
  /** `nullable: true` in OpenAPI 3.0, and `type: [type, 'null']` after it. */
  nullable?: true
}

// `OpenAPIV3.Document` has no `type: [type, 'null']`, which 3.1 and 3.2 need.
type EnumDocument = {
  openapi: string
  info: { title: string; version: string }
  paths: Record<string, never>
  components: { schemas: Record<string, unknown> }
}

/** An enum, and the Python type it gives. */
type EnumCase = EnumSchema & { python: string }

/**
 * Each rule of the Python generators for an enum that is not of strings,
 * by the name of its model. gen-pydantic adds a check to each `Literal`.
 */
export const enumCases: Record<string, EnumCase> = {
  Deleted: { type: 'boolean', values: [true], python: 'Literal[True]' },
  Kept: { type: 'boolean', values: [false], python: 'Literal[False]' },
  // An enum with both values limits nothing, in either order.
  Flag: { type: 'boolean', values: [true, false], python: 'bool' },
  Switch: { type: 'boolean', values: [false, true], python: 'bool' },
  Level: { type: 'integer', values: [1, 2], python: 'Literal[1, 2]' },
  Binary: { type: 'integer', values: [0, 1], python: 'Literal[0, 1]' },
  // The order of the document, with 0 and a negative number.
  Step: { type: 'integer', values: [2, 0, -3], python: 'Literal[2, 0, -3]' },
  Zero: { type: 'integer', values: [0], python: 'Literal[0]' },
  Highest: { type: 'integer', values: [9007199254740991], python: 'Literal[9007199254740991]' },
  Lowest: { type: 'integer', values: [-9007199254740991], python: 'Literal[-9007199254740991]' },
  // One value that is not safe makes the whole enum an `int`.
  TooHigh: { type: 'integer', values: [1, 9007199254740992], python: 'int' },
  TooLow: { type: 'integer', values: [-9007199254740992, 1], python: 'int' },
  Rate: { type: 'number', values: [1, 2.5], python: 'float' },
  WholeRate: { type: 'number', values: [1, 2], python: 'float' },
  EmptyFlag: { type: 'boolean', values: [], python: 'bool' },
  EmptyLevel: { type: 'integer', values: [], python: 'int' },
  // The parser removes the whole enum: one value does not match the type.
  BadFlag: { type: 'boolean', values: [true, 'no'], python: 'bool' },
  BadLevel: { type: 'integer', values: [1, 1.5], python: 'int' },
  NullNotAllowed: { type: 'boolean', values: [true, null], python: 'bool' },
  MaybeDeleted: { type: 'boolean', values: [true, null], nullable: true, python: 'Literal[True, None] | None' },
  MaybeKept: { type: 'boolean', values: [null, false], nullable: true, python: 'Literal[None, False] | None' },
  MaybeFlag: { type: 'boolean', values: [true, false, null], nullable: true, python: 'bool | None' },
  MaybeLevel: { type: 'integer', values: [0, null, 1], nullable: true, python: 'Literal[0, None, 1] | None' },
  MaybeTooHigh: { type: 'integer', values: [null, 9007199254740992], nullable: true, python: 'int | None' },
  MaybeRate: { type: 'number', values: [1, null], nullable: true, python: 'float | None' },
  // The list does not have `null`, and the type does.
  NullNotListed: { type: 'integer', values: [1], nullable: true, python: 'Literal[1] | None' },
}

const toSchema = ({ type, values, nullable }: EnumSchema, openapi: string): Record<string, unknown> => {
  if (!nullable) {
    return { type, enum: values }
  }

  return openapi.startsWith('3.0')
    ? { type, nullable, enum: values }
    : { type: [type, 'null'], enum: values }
}

/** A `oneOf` that can be `null`: `nullable: true` in OpenAPI 3.0, and a `null` member after it. */
const toNullableUnion = (members: Record<string, unknown>[], openapi: string): Record<string, unknown> => {
  return openapi.startsWith('3.0') ? { oneOf: members, nullable: true } : { oneOf: [...members, { type: 'null' }] }
}

type UnionCase = {
  members: [Record<string, unknown>, Record<string, unknown>]
  python: [string, string]
}

/**
 * Unions of an enum and a member that has a value that is equal in Python
 * (`0` and `False`), by the name of the model. `toEnumDocument` has each
 * one in both orders (`FalseOrInteger`, `FalseOrIntegerReversed`).
 */
export const unionCases: Record<string, UnionCase> = {
  FalseOrInteger: {
    members: [{ type: 'boolean', enum: [false] }, { type: 'integer' }],
    python: ['Literal[False]', 'int'],
  },
  TrueOrInteger: {
    members: [{ type: 'boolean', enum: [true] }, { type: 'integer' }],
    python: ['Literal[True]', 'int'],
  },
  FalseOrNumber: {
    members: [{ type: 'boolean', enum: [false] }, { type: 'number' }],
    python: ['Literal[False]', 'float'],
  },
  TrueOrNumber: {
    members: [{ type: 'boolean', enum: [true] }, { type: 'number' }],
    python: ['Literal[True]', 'float'],
  },
  BinaryOrBoolean: {
    members: [{ type: 'integer', enum: [0, 1] }, { type: 'boolean' }],
    python: ['Literal[0, 1]', 'bool'],
  },
  BinaryOrNumber: {
    members: [{ type: 'integer', enum: [0, 1] }, { type: 'number' }],
    python: ['Literal[0, 1]', 'float'],
  },
  OneOrTrue: {
    members: [{ type: 'integer', enum: [1] }, { type: 'boolean', enum: [true] }],
    python: ['Literal[1]', 'Literal[True]'],
  },
}

/**
 * A document with each case in each place, and a module for each: an alias
 * (`Level`), an inline property (`LevelField`), a property whose key is not
 * a Python name (`LevelKeyed`), an array (`LevelItems`) and a union
 * (`LevelUnion`). None of these modules has two places, so that a `Literal`
 * whose import is missing cannot use the import of another place.
 */
export const toEnumDocument = (openapi: string): EnumDocument => ({
  openapi,
  info: { title: 'Enum fixture', version: '0.0.1' },
  paths: {},
  components: {
    schemas: {
      ...Object.fromEntries(
        Object.entries(enumCases).flatMap(([name, enumCase]) => {
          const schema = toSchema(enumCase, openapi)

          return [
            [name, schema],
            [`${name}Field`, { type: 'object', required: ['value'], properties: { value: schema } }],
            [`${name}Keyed`, { type: 'object', required: ['x-value'], properties: { 'x-value': schema } }],
            [`${name}Items`, { type: 'array', items: schema }],
            [`${name}Union`, { oneOf: [schema, { type: 'string' }] }],
          ]
        }),
      ),
      ...Object.fromEntries(
        Object.entries(unionCases).flatMap(([name, { members }]) => {
          const orders = [
            { name, schema: { oneOf: members } },
            { name: `${name}Reversed`, schema: { oneOf: members.toReversed() } },
          ]

          return orders.flatMap(({ name, schema }) => [
            [name, schema],
            [`${name}Holder`, {
              type: 'object',
              required: ['value'],
              properties: {
                value: schema,
                items: { type: 'array', items: schema },
                entries: { type: 'object', additionalProperties: schema },
                maybe: schema,
              },
            }],
          ])
        }),
      ),
      // Models with the names that a module with an enum imports.
      ...Object.fromEntries(
        ['Annotated', 'Literal', 'NotBool', 'OnlyBool'].map((name) => [name, {
          type: 'object',
          required: ['flag', 'level'],
          properties: { flag: { type: 'boolean', enum: [true] }, level: { type: 'integer', enum: [1] } },
        }]),
      ),
      NamedAsImports: {
        type: 'object',
        required: ['flag', 'level', 'first', 'second', 'third', 'fourth'],
        properties: {
          flag: { type: 'boolean', enum: [true] },
          level: { type: 'integer', enum: [1] },
          first: { $ref: '#/components/schemas/Annotated' },
          second: { $ref: '#/components/schemas/Literal' },
          third: { $ref: '#/components/schemas/NotBool' },
          fourth: { $ref: '#/components/schemas/OnlyBool' },
        },
      },
      // A member that converts a whole float is before the plain integer
      // (`ZeroOrTimeOrInteger`), or after it (`ZeroOrIntegerOrTime`).
      ...Object.fromEntries(
        Object.entries({
          Boolean: { type: 'boolean' },
          Time: { type: 'string', format: 'date-time' },
          Date: { type: 'string', format: 'date' },
        }).flatMap(([name, schema]) => {
          const zero = { type: 'integer', enum: [0] }
          const integer = { type: 'integer' }

          return [
            [`ZeroOr${name}OrInteger`, { oneOf: [zero, schema, integer] }],
            [`ZeroOrIntegerOr${name}`, { oneOf: [zero, integer, schema] }],
          ]
        }),
      ),
      // The same in a union of models, with these types in the field `v`.
      Nil: { type: 'object', required: ['v'], properties: { v: { type: 'integer', enum: [0] } } },
      Moment: { type: 'object', required: ['v'], properties: { v: { type: 'string', format: 'date-time' } } },
      NilOrMomentOrCount: {
        oneOf: ['Nil', 'Moment', 'Count'].map((name) => ({ $ref: `#/components/schemas/${name}` })),
      },
      NilOrCountOrMoment: {
        oneOf: ['Nil', 'Count', 'Moment'].map((name) => ({ $ref: `#/components/schemas/${name}` })),
      },
      // The same members in two orders, for the cache of unions in Python
      // (#212): the union that is made first can give its order to the other.
      IntegerOrDateOrFalse: {
        oneOf: [{ type: 'integer' }, { type: 'string', format: 'date' }, { type: 'boolean', enum: [false] }],
      },
      DateOrIntegerOrFalse: {
        oneOf: [{ type: 'string', format: 'date' }, { type: 'integer' }, { type: 'boolean', enum: [false] }],
      },
      MaybeIntegerOrFalse: toNullableUnion([{ type: 'integer' }, { type: 'boolean', enum: [false] }], openapi),
      MaybeFalseOrInteger: toNullableUnion([{ type: 'boolean', enum: [false] }, { type: 'integer' }], openapi),
      // The advice of the third limit: a plain integer beside an integer
      // enum and a `number` keeps each integer exact.
      BinaryOrIntegerOrNumber: {
        oneOf: [{ type: 'integer', enum: [0, 1] }, { type: 'integer' }, { type: 'number' }],
      },
      NumberOrIntegerOrBinary: {
        oneOf: [{ type: 'number' }, { type: 'integer' }, { type: 'integer', enum: [0, 1] }],
      },
      // A member that can read a number that the enum does not have.
      TimeOrZero: { oneOf: [{ type: 'string', format: 'date-time' }, { type: 'integer', enum: [0] }] },
      // Unions of models, in both orders. The enum is in a field of one model.
      Off: { type: 'object', required: ['v'], properties: { v: { type: 'boolean', enum: [false] } } },
      Count: { type: 'object', required: ['v'], properties: { v: { type: 'integer' } } },
      OffOrCount: { oneOf: [{ $ref: '#/components/schemas/Off' }, { $ref: '#/components/schemas/Count' }] },
      CountOrOff: { oneOf: [{ $ref: '#/components/schemas/Count' }, { $ref: '#/components/schemas/Off' }] },
      Customer: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string' }, name: { type: 'string' } },
      },
      Gone: {
        type: 'object',
        required: ['id', 'deleted'],
        properties: { id: { type: 'string' }, deleted: { type: 'boolean', enum: [true] } },
      },
      CustomerOrGone: { oneOf: [{ $ref: '#/components/schemas/Customer' }, { $ref: '#/components/schemas/Gone' }] },
      GoneOrCustomer: { oneOf: [{ $ref: '#/components/schemas/Gone' }, { $ref: '#/components/schemas/Customer' }] },
      Untyped: { enum: [true] },
      // With no `type`, the parser reads a boolean `default` or `example` as `type: boolean`.
      TrueByDefault: { enum: [true], default: true },
      FalseByExample: { enum: [false], example: false },
      // Not in `enumCases`: in a union, the parser reads each as the `null` member.
      OnlyNullFlag: toSchema({ type: 'boolean', values: [null], nullable: true }, openapi),
      OnlyNullLevel: toSchema({ type: 'integer', values: [null], nullable: true }, openapi),
      OnlyNullText: toSchema({ type: 'string', values: [null], nullable: true }, openapi),
    },
  },
})
