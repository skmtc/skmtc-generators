const maybeFlag = { type: 'boolean', enum: [true], nullable: true }
const maybeZero = { type: 'integer', enum: [0], nullable: true }

const toResponses = (schema: unknown) => ({
  '200': { description: 'ok', content: { 'application/json': { schema } } },
})

/**
 * The known limit of the type check (#212): a response that can be `null`,
 * with a boolean or an integer enum. Inline, the SDK writes
 * `cast_to=Annotated[…] | None`, which pyright refuses as a value. With a
 * `$ref`, `cast_to` is the name of the alias, which pyright accepts. Each
 * tag is a resource of its own, so pyright names the module of each error.
 */
export const nullable = {
  openapi: '3.0.3',
  info: { title: 'Nullable', version: '1.0.0' },
  paths: {
    '/inline/flag': { get: { tags: ['inline-flag'], responses: toResponses(maybeFlag) } },
    '/inline/zero': { get: { tags: ['inline-zero'], responses: toResponses(maybeZero) } },
    '/ref/flag': {
      get: { tags: ['ref-flag'], responses: toResponses({ $ref: '#/components/schemas/MaybeFlag' }) },
    },
    '/ref/zero': {
      get: { tags: ['ref-zero'], responses: toResponses({ $ref: '#/components/schemas/MaybeZero' }) },
    },
  },
  components: {
    schemas: {
      MaybeFlag: maybeFlag,
      MaybeZero: maybeZero,
    },
  },
}
