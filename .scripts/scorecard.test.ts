import { assertEquals } from '@std/assert'
import {
  toBucket,
  toLevel,
  toOrigins,
  toRegressions,
  toRunFaults,
  toUpdated,
  type GeneratorRecord,
  type ScorecardRecord
} from './scorecard.ts'

Deno.test('toBucket - two faults with one cause are one bucket, whatever the names in them', () => {
  assertEquals(
    toBucket(
      "Registered definition mismatch: 'AuditLog' in file '@/types/auditLog.generated.ts'. Cached key 'a|AuditLog|main' does not match new key 'a|audit_log|main'"
    ),
    'Registered definition mismatch'
  )

  // The trap: these messages start with the name of a model or with a pointer, with no quotes.
  assertEquals(
    toBucket(
      'google.protobuf.Value is recursive, which gen-arktype cannot render: each model is a lone type(…), and a reference back to google.protobuf.Value fails when the module loads.'
    ),
    toBucket(
      'Message is recursive, which gen-arktype cannot render: each model is a lone type(…), and a reference back to Message fails when the module loads.'
    )
  )
  assertEquals(
    toBucket(
      '#/components/schemas/PriceParams/oneOf/1/allOf is an allOf that keeps a $ref, which gen-pydantic cannot render: Python has no intersection of types.'
    ),
    toBucket(
      '#/components/schemas/A/allOf is an allOf that keeps a $ref, which gen-go-json cannot render: Go has no intersection of types.'
    )
  )
})

Deno.test('toBucket - a message that says where it was thrown keeps what is wrong, and a plain message stays whole', () => {
  assertEquals(
    toBucket(
      "Invariant failed: '@/x.go' has two schemas for the type 'UserDetails': the schema at '#/a', and the inline schema at '#/b'."
    ),
    "'…' has two schemas for the type '…'"
  )
  // The code of a compiler error stays whole, and other numbers go.
  assertEquals(toBucket('TS2589 Type instantiation is excessively deep at 12.'), 'TS2589 Type instantiation is excessively deep at N.')
  // The trap: the first word is not a name to remove.
  assertEquals(toBucket('$ref.startsWith is not a function'), '$ref.startsWith is not a function')
})

Deno.test('toRunFaults - one line for each kind of fault of a failed run, with no trail', () => {
  const message = [
    'generate phase failed: Generation failed for 3 subject(s):',
    "File '@/a.ts' differs from '@/A.ts' only in case.",
    '  in generate:gen:A:variant:main',
    '',
    'Registered definition mismatch: …',
    '  in generate:gen:b:variant:main',
    '  and 2 more'
  ].join('\n')

  assertEquals(toRunFaults(message), [
    "File '@/a.ts' differs from '@/A.ts' only in case.",
    'Registered definition mismatch: …'
  ])
})

const toGenerator = (
  language: string,
  buckets: string[],
  inserts: string[] = []
): GeneratorRecord => ({
  language,
  inserts,
  run: {
    documents: 10,
    failed: buckets.length,
    buckets: Object.fromEntries(buckets.map(bucket => [bucket, 1]))
  },
  compile: null
})

Deno.test('toLevel - a fault in more than one language is of core, and one in each root generator of a language is of the language package', () => {
  const generators = {
    'gen-typescript': toGenerator('typescript', ['clash']),
    'gen-pydantic': toGenerator('python', ['clash', 'module name']),
    'gen-typeddict': toGenerator('python', ['module name', 'only typeddict']),
    // The trap: it has the faults of the generator it inserts, and none of its own.
    'gen-httpx-pydantic': toGenerator('python', ['clash', 'module name'], ['gen-pydantic'])
  }

  assertEquals(toOrigins('clash', generators), ['gen-typescript', 'gen-pydantic'])
  assertEquals(toLevel('clash', generators), 'core')
  assertEquals(toLevel('module name', generators), 'language package')
  assertEquals(toLevel('only typeddict', generators), 'generator')
})

const toRecord = (generators: Record<string, GeneratorRecord>): ScorecardRecord => ({
  core: 'jsr:@skmtc/core@0.0.0',
  generators
})

Deno.test('toRegressions - more failed documents, a new bucket and a new generator are worse; fewer are not', () => {
  const recorded = toRecord({
    'gen-a': toGenerator('typescript', ['clash', 'case']),
    'gen-b': toGenerator('typescript', ['clash'])
  })

  assertEquals(toRegressions(recorded, recorded), [])
  assertEquals(toRegressions(recorded, toRecord({ 'gen-a': toGenerator('typescript', ['clash']) })), [])

  assertEquals(
    toRegressions(
      recorded,
      toRecord({
        'gen-b': toGenerator('typescript', ['clash', 'new fault']),
        'gen-c': toGenerator('go', [])
      })
    ),
    [
      'gen-b: run failed for 2 documents, and the record has 1',
      'gen-b: new in run: new fault',
      'gen-c: not in the record'
    ]
  )
})

Deno.test('toRegressions - a stage that did not run is not compared', () => {
  const withCompile: GeneratorRecord = {
    ...toGenerator('go', []),
    compile: { documents: 5, failed: 1, buckets: { redeclared: 1 } }
  }

  assertEquals(
    toRegressions(toRecord({ 'gen-go': withCompile }), toRecord({ 'gen-go': toGenerator('go', []) })),
    []
  )
})

Deno.test('toUpdated - a generator that did not run keeps its entry, and a compile stage that did not run stays', () => {
  const compiled: GeneratorRecord = {
    ...toGenerator('go', ['clash']),
    compile: { documents: 5, failed: 0, buckets: {} }
  }
  const recorded = toRecord({ 'gen-go': compiled, 'gen-zod': toGenerator('typescript', ['clash']) })

  // Only gen-go ran, with `--stages run`, and it has no fault now.
  const updated = toUpdated(recorded, toRecord({ 'gen-go': toGenerator('go', []) }))

  assertEquals(updated.generators['gen-go'].run.failed, 0)
  assertEquals(updated.generators['gen-go'].compile, compiled.compile)
  assertEquals(updated.generators['gen-zod'], recorded.generators['gen-zod'])
})
