const flag = { type: 'boolean', enum: [true] }
const off = { type: 'boolean', enum: [false] }
const level = { type: 'integer', enum: [1, 2] }
const zero = { type: 'integer', enum: [0] }

const toBody = (schema: unknown) => ({ content: { 'application/json': { schema } } })

const toResponses = (schema: unknown) => ({ '200': { description: 'ok', ...toBody(schema) } })

/**
 * The document of the enum checks: a boolean and an integer enum in each
 * place of a request, and as a response. Each tag is a resource of its own,
 * so no import of one place can serve another.
 */
export const enums = {
  openapi: '3.0.3',
  info: { title: 'Enums', version: '1.0.0' },
  paths: {
    '/path/{flag}/{off}/{level}/{zero}': {
      get: {
        tags: ['path'],
        parameters: Object.entries({ flag, off, level, zero }).map(([name, schema]) => ({
          name,
          in: 'path',
          required: true,
          schema,
        })),
        responses: { '204': { description: 'ok' } },
      },
    },
    '/query': {
      get: {
        tags: ['query'],
        parameters: Object.entries({ flag, off, level, zero }).map(([name, schema]) => ({ name, in: 'query', schema })),
        responses: { '204': { description: 'ok' } },
      },
    },
    '/header': {
      get: {
        tags: ['header'],
        parameters: Object.entries({ 'X-Flag': flag, 'X-Off': off, 'X-Level': level, 'X-Zero': zero }).map((
          [name, schema],
        ) => ({ name, in: 'header', schema })),
        responses: { '204': { description: 'ok' } },
      },
    },
    '/body': {
      post: {
        tags: ['body'],
        requestBody: { required: true, ...toBody({ $ref: '#/components/schemas/Setting' }) },
        responses: toResponses({ $ref: '#/components/schemas/Setting' }),
      },
    },
    '/body/limit': {
      post: {
        tags: ['limit-body'],
        requestBody: { required: true, ...toBody({ $ref: '#/components/schemas/Limit' }) },
        responses: toResponses({ $ref: '#/components/schemas/Limit' }),
      },
    },
    '/body/model': {
      post: {
        tags: ['model-body'],
        requestBody: {
          required: true,
          ...toBody({ oneOf: [{ $ref: '#/components/schemas/Off' }, { $ref: '#/components/schemas/Count' }] }),
        },
        responses: toResponses({
          oneOf: [{ $ref: '#/components/schemas/Off' }, { $ref: '#/components/schemas/Count' }],
        }),
      },
    },
    '/body/window': {
      post: {
        tags: ['window-body'],
        requestBody: { required: true, ...toBody({ $ref: '#/components/schemas/Window' }) },
        responses: toResponses({ $ref: '#/components/schemas/Window' }),
      },
    },
    '/body/reading': {
      post: {
        tags: ['reading-body'],
        requestBody: { required: true, ...toBody({ $ref: '#/components/schemas/Reading' }) },
        responses: toResponses({ $ref: '#/components/schemas/Reading' }),
      },
    },
    '/body/flag': {
      post: {
        tags: ['flag-body'],
        requestBody: { required: true, ...toBody(flag) },
        responses: { '204': { description: 'ok' } },
      },
    },
    '/body/level': {
      post: {
        tags: ['level-body'],
        requestBody: { required: true, ...toBody(level) },
        responses: { '204': { description: 'ok' } },
      },
    },
    '/response/flag': { get: { tags: ['flag-response'], responses: toResponses(flag) } },
    '/response/levels': {
      get: { tags: ['levels-response'], responses: toResponses({ type: 'array', items: level }) },
    },
    '/response/inline': {
      get: {
        tags: ['inline-response'],
        responses: toResponses({ type: 'object', required: ['deleted'], properties: { deleted: flag } }),
      },
    },
  },
  components: {
    schemas: {
      Setting: {
        type: 'object',
        required: ['flag', 'off', 'level', 'zero'],
        properties: { flag, off, level, zero },
      },
      // In Python, `0` is equal to `false`, and `1` to `true`.
      Limit: {
        type: 'object',
        required: ['limit', 'limitLast', 'ratio', 'mode'],
        properties: {
          limit: { oneOf: [off, { type: 'integer' }] },
          limitLast: { oneOf: [{ type: 'integer' }, off] },
          ratio: { oneOf: [{ type: 'number' }, off] },
          mode: { oneOf: [level, { type: 'boolean' }] },
        },
      },
      // The same members in two orders. pydantic makes `start` first, and
      // Python's cache gives its order to `end` (#212).
      Window: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { oneOf: [{ type: 'string', format: 'date' }, { type: 'integer' }, off] },
          end: { oneOf: [{ type: 'integer' }, { type: 'string', format: 'date' }, off] },
        },
      },
      // An integer that only the `number` member allows becomes a `float`.
      Reading: {
        type: 'object',
        required: ['value'],
        properties: { value: { oneOf: [level, { type: 'number' }] } },
      },
      Off: { type: 'object', required: ['v'], properties: { v: off } },
      Count: { type: 'object', required: ['v'], properties: { v: { type: 'integer' } } },
    },
  },
}
