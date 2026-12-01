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

/** Each rule of the Python generators for an enum that is not of strings, by the name of its model. */
export const enumCases: Record<string, EnumCase> = {
  Deleted: { type: 'boolean', values: [true], python: 'Literal[True]' },
  Kept: { type: 'boolean', values: [false], python: 'Literal[False]' },
  // An enum with both values limits nothing, in either order.
  Flag: { type: 'boolean', values: [true, false], python: 'bool' },
  Switch: { type: 'boolean', values: [false, true], python: 'bool' },
  Level: { type: 'integer', values: [1, 2], python: 'Literal[1, 2]' },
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

/**
 * A document with each case in each place, and a module for each: an alias
 * (`Level`), an inline property (`LevelField`), a property whose key is not
 * a Python name (`LevelKeyed`), an array (`LevelItems`) and a union
 * (`LevelUnion`). No module has two places, so that a `Literal` whose
 * import is missing cannot use the import of another place.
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
      // Python sees `1` and `True` as equal.
      OneOrTrue: { oneOf: [{ type: 'integer', enum: [1] }, { type: 'boolean', enum: [true] }] },
      // An enum beside a member of another type that has an equal value, in both orders.
      FalseOrInteger: { oneOf: [{ type: 'boolean', enum: [false] }, { type: 'integer' }] },
      IntegerOrFalse: { oneOf: [{ type: 'integer' }, { type: 'boolean', enum: [false] }] },
      TrueOrNumber: { oneOf: [{ type: 'boolean', enum: [true] }, { type: 'number' }] },
      LevelOrBoolean: { oneOf: [{ type: 'integer', enum: [1, 2] }, { type: 'boolean' }] },
      BooleanOrLevel: { oneOf: [{ type: 'boolean' }, { type: 'integer', enum: [1, 2] }] },
      Untyped: { enum: [true] },
      // Not in `enumCases`: in a union, the parser reads each as the `null` member.
      OnlyNullFlag: toSchema({ type: 'boolean', values: [null], nullable: true }, openapi),
      OnlyNullLevel: toSchema({ type: 'integer', values: [null], nullable: true }, openapi),
      OnlyNullText: toSchema({ type: 'string', values: [null], nullable: true }, openapi),
    },
  },
})
