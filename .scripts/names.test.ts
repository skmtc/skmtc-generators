import { assertEquals } from '@std/assert'
import type { Pattern } from '@skmtc/cake-shop/names/patterns'
import { type NamesRecord, toCountTable, toPatternDocument, toPatternSubjects, toPatternTable } from './names.ts'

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

const modelPattern: Pattern = {
  kind: 'model',
  id: 'model-named-error',
  title: 'A model with the name Error',
  why: 'The name is taken.',
  subject: 'Error',
  schemas: { Error: text, Holder: text }
}

const operationPattern: Pattern = {
  kind: 'operation',
  id: 'body-pattern',
  title: 'A body',
  why: 'It is a body.',
  path: '/a',
  method: 'post',
  operation: { responses: {} },
  schemas: { Body: text }
}

Deno.test('toPatternDocument - a model pattern keeps each schema of the pattern, and no path', () => {
  assertEquals(toPatternDocument({ document, pattern: modelPattern }), {
    openapi: '3.1.0',
    info: { title: 'Names', version: '1' },
    tags: [],
    paths: {},
    components: { schemas: { Error: text, Holder: text } }
  })
})

// The trap: with each schema of Names in the document, a model with the name
// `Error` can fail the run of a pattern that does not have it.
Deno.test('toPatternDocument - an operation pattern keeps its operation, its schemas and the other components', () => {
  assertEquals(toPatternDocument({ document, pattern: operationPattern }), {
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

Deno.test('toPatternSubjects - the name of a subject is its component, or its method and path', () => {
  const subjects = toPatternSubjects(document, [modelPattern, operationPattern])

  assertEquals(
    subjects.map(({ id, kind, name, version }) => ({ id, kind, name, version })),
    [
      { id: 'model-named-error', kind: 'model', name: 'Error', version: '3.1' },
      { id: 'body-pattern', kind: 'operation', name: 'POST /a', version: '3.1' }
    ]
  )
})

const record: NamesRecord = {
  core: 'jsr:@skmtc/core@1.0.0',
  cakeShop: 'jsr:@skmtc/cake-shop@1.0.0',
  patterns: [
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

Deno.test('toPatternTable - one row for each pattern of the kind, and the generators in order', () => {
  assertEquals(toPatternTable('model', record), [
    '| Pattern | a | b |',
    '| --- | --- | --- |',
    '| `one` | fallback | rendered |',
    '| `two` | rendered | failed |'
  ])
})

Deno.test('toCountTable - the number of patterns in each state, for each generator of the kind', () => {
  assertEquals(toCountTable('model', record), [
    '| Generator | rendered | fallback | no file | failed | skipped |',
    '| --- | --- | --- | --- | --- | --- |',
    '| gen-a | 1 | 1 | 0 | 0 | 0 |',
    '| gen-b | 1 | 0 | 0 | 1 | 0 |'
  ])
})
