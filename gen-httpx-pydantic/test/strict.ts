const none = { description: 'no body' }

const toBody = (schema: unknown) => ({
  description: 'a body',
  content: { 'application/json': { schema } },
})

const item = toBody({ $ref: '#/components/schemas/Item' })
const text = toBody({ type: 'string', nullable: true })
const bytes = {
  description: 'bytes',
  content: { 'application/octet-stream': { schema: { type: 'string' } } },
}

/** The successes of one operation for each case of a status with a body, or with none. */
const responses: Record<string, Record<string, unknown>> = {
  '/body/200': { '200': item },
  '/body/201': { '201': item },
  '/body/204': { '204': item },
  '/none/200': { '200': none },
  '/none/201': { '201': none },
  '/none/204': { '204': none },
  '/mixed': { '200': item, '204': none },
  // The lowest status has no body, so the type comes from the 201.
  '/mixed/late': { '200': none, '201': item },
  '/mixed/inline': {
    '200': toBody({ type: 'object', required: ['id'], properties: { id: { type: 'integer' } } }),
    '204': none,
  },
  '/range/body': { '2XX': item },
  '/range/none': { '2XX': none },
  // An exact status wins over the range. The second key is in lower case.
  '/range/rest': { '200': item, '2XX': none },
  '/range/except': { '204': none, '2xx': item },
  '/default/body': { default: item },
  '/default/none': { default: none },
  // Beside a success, `default` is the response of the errors.
  '/default/beside': { '200': item, default: none },
  '/default/problem': { '204': none, default: item },
  '/nullable': { '200': text },
  '/nullable/mixed': { '200': text, '204': none },
  '/failures': { '400': none },
  // The 201 is not JSON, so this operation gets no method.
  '/mixed/bytes': { '200': none, '201': bytes },
}

const name = { name: 'name', in: 'path', required: true, schema: { type: 'string' } }

/** The document of the checks of the host, the login and the responses. */
export const strict = {
  openapi: '3.0.3',
  info: { title: 'Strict', version: '1.0.0' },
  paths: {
    ...Object.fromEntries(
      Object.entries(responses).map(([path, responses]) => [path, { get: { tags: ['answers'], responses } }]),
    ),
    '/items/{name}': {
      get: {
        tags: ['items'],
        parameters: [name, { name: 'X-Api-Key', in: 'header', schema: { type: 'string' } }],
        responses: { '200': item },
      },
      delete: { tags: ['items'], parameters: [name], responses: { '204': none } },
    },
    '//evil.test/x': { get: { tags: ['items'], responses: { '200': item } } },
  },
  components: {
    schemas: {
      Item: { type: 'object', required: ['id'], properties: { id: { type: 'integer' } } },
    },
  },
}
