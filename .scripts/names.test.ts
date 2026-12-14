import { assertEquals } from '@std/assert'
import type { Form } from '@skmtc/cake-shop/names/forms'
import { type NamesRecord, toCountTable, toFormDocument, toFormSubjects, toFormTable } from './names.ts'

const text = { type: 'string' }

const document = {
  openapi: '3.1.0',
  info: { title: 'Names', version: '1' },
  tags: [{ name: 'a' }],
  paths: {
    '/a': { get: { responses: {} }, post: { responses: {} } },
    '/b': { get: { responses: {} } }
  },
  components: {
    parameters: { Limit: { name: 'limit', in: 'query', schema: text } },
    schemas: { Error: text, Holder: text, Body: text, Other: text }
  }
}

const modelForm: Form = {
  kind: 'model',
  id: 'model-named-error',
  title: 'A model with the name Error',
  why: 'The name is taken.',
  subject: 'Error',
  schemas: { Error: text, Holder: text }
}

const operationForm: Form = {
  kind: 'operation',
  id: 'body-form',
  title: 'A body',
  why: 'It is a body.',
  path: '/a',
  method: 'post',
  operation: { responses: {} },
  schemas: { Body: text }
}

Deno.test('toFormDocument - a model form keeps each schema of the form, and no path', () => {
  assertEquals(toFormDocument({ document, form: modelForm }), {
    openapi: '3.1.0',
    info: { title: 'Names', version: '1' },
    tags: [],
    paths: {},
    components: { schemas: { Error: text, Holder: text } }
  })
})

// The trap: with each schema of Names in the document, a model with the name
// `Error` can fail the run of a form that does not have it.
Deno.test('toFormDocument - an operation form keeps its operation, its schemas and the other components', () => {
  assertEquals(toFormDocument({ document, form: operationForm }), {
    openapi: '3.1.0',
    info: { title: 'Names', version: '1' },
    tags: [{ name: 'a' }],
    paths: { '/a': { post: { responses: {} } } },
    components: {
      parameters: { Limit: { name: 'limit', in: 'query', schema: text } },
      schemas: { Body: text }
    }
  })
})

Deno.test('toFormSubjects - the name of a subject is its component, or its method and path', () => {
  const subjects = toFormSubjects(document, [modelForm, operationForm])

  assertEquals(
    subjects.map(({ id, kind, name, version }) => ({ id, kind, name, version })),
    [
      { id: 'model-named-error', kind: 'model', name: 'Error', version: '3.1' },
      { id: 'body-form', kind: 'operation', name: 'POST /a', version: '3.1' }
    ]
  )
})

const record: NamesRecord = {
  core: 'jsr:@skmtc/core@1.0.0',
  cakeShop: 'jsr:@skmtc/cake-shop@1.0.0',
  forms: [
    { id: 'one', kind: 'model', subject: 'One' },
    { id: 'two', kind: 'model', subject: 'Two' },
    { id: 'three', kind: 'operation', subject: 'GET /three' }
  ],
  generators: {
    'gen-b': { kind: 'model', states: { one: 'rendered', two: 'failed' }, faults: { two: ['a cause'] } },
    'gen-a': { kind: 'model', states: { one: 'fallback', two: 'rendered' }, faults: {} },
    'gen-c': { kind: 'operation', states: { three: 'skipped' }, faults: {} }
  }
}

Deno.test('toFormTable - one row for each form of the kind, and the generators in order', () => {
  assertEquals(toFormTable('model', record), [
    '| Form | a | b |',
    '| --- | --- | --- |',
    '| `one` | fallback | rendered |',
    '| `two` | rendered | failed |'
  ])
})

Deno.test('toCountTable - the number of forms in each state, for each generator of the kind', () => {
  assertEquals(toCountTable('model', record), [
    '| Generator | rendered | fallback | no file | failed | skipped |',
    '| --- | --- | --- | --- | --- | --- |',
    '| gen-a | 1 | 1 | 0 | 0 | 0 |',
    '| gen-b | 1 | 0 | 0 | 1 | 0 |'
  ])
})
