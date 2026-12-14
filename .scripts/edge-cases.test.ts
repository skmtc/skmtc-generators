import { assertEquals } from '@std/assert'
import { NO_FILE } from './scorecard-coverage.ts'
import {
  toCaseSubjects,
  toGeneratorCases,
  toGeneratorSection,
  toKind,
  toPage,
  toSiteSubject,
  toState,
  toTable,
  type CaseText,
  type EdgeCaseRecord
} from './edge-cases.ts'

const document = {
  openapi: '3.1.0',
  paths: {
    '/a': {
      get: { 'x-skmtc-edge-case': 'callbacks', responses: {} },
      post: { responses: {} }
    }
  },
  webhooks: { changed: { post: { responses: {} } } },
  components: {
    schemas: {
      Other: { type: 'string' },
      Used: { type: 'number' },
      Case: { 'x-skmtc-edge-case': 'not', not: { $ref: '#/components/schemas/Used' } }
    },
    securitySchemes: { Tls: { 'x-skmtc-edge-case': 'mutual-tls', type: 'mutualTLS' } }
  }
}

Deno.test('a site that is a component schema is the subject of a model generator, in a document of its own', () => {
  const subject = toSiteSubject({
    site: { id: 'not', path: ['components', 'schemas', 'Case'] },
    version: '3.1',
    document
  })

  assertEquals(subject.kind, 'model')
  assertEquals(subject.name, 'Case')
  assertEquals(subject.document, {
    openapi: '3.1.0',
    tags: [],
    paths: {},
    components: { schemas: { Case: document.components.schemas.Case, Used: { type: 'number' } } }
  })
})

// The trap: a webhook of Enhanced refers to a component that the document
// of one component does not have, and the run then fails for each generator.
Deno.test('the document of a component has no webhooks', () => {
  const subject = toSiteSubject({
    site: { id: 'not', path: ['components', 'schemas', 'Case'] },
    version: '3.1',
    document
  })

  assertEquals(JSON.stringify(subject.document).includes('webhooks'), false)
})

Deno.test('a site that is an operation is the subject of an operation generator, with only that operation', () => {
  const subject = toSiteSubject({ site: { id: 'callbacks', path: ['paths', '/a', 'get'] }, version: '3.1', document })

  assertEquals(subject.kind, 'operation')
  assertEquals(subject.name, 'GET /a')
  assertEquals(subject.document, { ...document, paths: { '/a': { get: document.paths['/a'].get } } })
})

Deno.test('a site that is no schema and no operation has no kind', () => {
  const subject = toSiteSubject({
    site: { id: 'mutual-tls', path: ['components', 'securitySchemes', 'Tls'] },
    version: '3.1',
    document
  })

  assertEquals([subject.kind, subject.name, subject.document], [null, null, null])
})

Deno.test('a case has one subject, from the first document that has its site, in the order of the list', () => {
  const older = { openapi: '3.0.3', components: { schemas: { Case: { 'x-skmtc-edge-case': 'not' } } } }
  const subjects = toCaseSubjects([
    { version: '3.1', document },
    { version: '3.0', document: older }
  ])

  assertEquals(
    subjects.map(({ id, version }) => [id, version]),
    [
      ['not', '3.1'],
      ['callbacks', '3.1'],
      ['mutual-tls', '3.1']
    ]
  )
})

Deno.test('a run with no file for its subject is not a failed run', () => {
  assertEquals(toState({ name: 'A', state: 'failed', buckets: [NO_FILE] }), 'no file')
  assertEquals(toState({ name: 'A', state: 'failed', buckets: ['a fault'] }), 'failed')
  assertEquals(toState({ name: 'A', state: 'fallback' }), 'fallback')
})

Deno.test('the kind of a generator is from the type of its entry', () => {
  assertEquals([toKind('model'), toKind('oasOperation'), toKind('webhook')], ['model', 'operation', null])
})

Deno.test('a generator has a state for each case of its kind, and the buckets of each failed run', () => {
  const subjects = toCaseSubjects([{ version: '3.1', document }])
  const cases = toGeneratorCases({
    kind: 'model',
    subjects,
    run: ({ name }) => ({ name: name ?? '', state: 'failed', buckets: ['a fault'] })
  })

  assertEquals(cases, { kind: 'model', states: { not: 'failed' }, faults: { not: ['a fault'] } })
})

const record: EdgeCaseRecord = {
  core: 'core',
  cakeShop: 'cake-shop',
  cases: [
    { id: 'not', version: '3.1', kind: 'model', subject: 'Case' },
    { id: 'callbacks', version: '3.1', kind: 'operation', subject: 'GET /a' },
    { id: 'mutual-tls', version: '3.1', kind: null, subject: null }
  ],
  generators: {
    'gen-zod': { kind: 'model', states: { not: 'failed' }, faults: { not: ['a fault'] } },
    'gen-typescript': { kind: 'model', states: { not: 'rendered' }, faults: {} },
    'gen-hono': { kind: 'operation', states: { callbacks: 'rendered' }, faults: {} }
  }
}

const texts: CaseText[] = [
  { id: 'not', rule: 'skmtc-not', title: 'a schema with not' },
  { id: 'callbacks', rule: null, title: 'an operation with callbacks' },
  { id: 'mutual-tls', rule: null, title: 'a security scheme of the type mutualTLS' }
]

Deno.test('the table has one row for each case of a kind and one column for each generator of that kind', () => {
  assertEquals(toTable({ kind: 'model', record, texts }), [
    '| Case | Version | typescript | zod |',
    '| --- | --- | --- | --- |',
    '| [`not`](https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md#skmtc-not) | 3.1 | rendered | failed |'
  ])
})

Deno.test('the section of a generator lists the cases that it does not render', () => {
  assertEquals(toGeneratorSection('gen-zod', record.generators['gen-zod']), [
    '### gen-zod',
    '',
    '- `not`: failed: a fault',
    ''
  ])

  assertEquals(toGeneratorSection('gen-typescript', record.generators['gen-typescript']), [
    '### gen-typescript',
    '',
    'Each case is rendered.',
    ''
  ])
})

Deno.test('the page lists a case with no subject apart, and has a section for each generator', () => {
  const page = toPage(record, texts)

  assertEquals(page.includes('- `mutual-tls`: a security scheme of the type mutualTLS'), true)
  assertEquals(page.includes('### gen-hono\n\nEach case is rendered.'), true)
})
