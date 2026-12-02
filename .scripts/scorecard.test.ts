import { assertEquals, assertThrows } from '@std/assert'
import {
  toBucket,
  toCoverageCells,
  toLevel,
  toModelSetup,
  toOrigins,
  toRegressions,
  toRunFaults,
  toStages,
  toUpdated,
  type GeneratorRecord,
  type ScorecardRecord
} from './scorecard.ts'
import {
  countFallbacks,
  NO_FILE,
  toClosure,
  toComponentDocument,
  toComponentFiles,
  toCoverageRecord,
  toCoverageRegressions,
  toFallbackTypes,
  toPlainName,
  toOutcome,
  hasSubjects,
  toSubjects,
  type CoverageRecord,
  type Fallbacks
} from './scorecard-coverage.ts'
import { setups } from './scorecard-setups.ts'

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
  compile: null,
  coverage: null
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

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` })

const small = {
  openapi: '3.0.3',
  tags: [{ name: 'pets' }],
  paths: {
    '/pets': { parameters: [{ name: 'shop', in: 'query' }], summary: 'Pets', get: { responses: {} }, post: { responses: {} } },
    '/pets/{id}': { delete: { responses: {} } }
  },
  components: {
    schemas: {
      Pet: { type: 'object', properties: { owner: ref('Owner') } },
      Owner: { type: 'object', properties: { pets: { type: 'array', items: ref('Pet') } } },
      Animal: {
        oneOf: [ref('Cat')],
        discriminator: { propertyName: 'kind', mapping: { dog: '#/components/schemas/Dog' } }
      },
      Cat: { type: 'object' },
      Dog: { type: 'object' },
      Lone: { type: 'string' }
    }
  }
}

Deno.test('toClosure - a component with each component it refers to; a cycle ends, and the mapping of a discriminator counts', () => {
  const { schemas } = small.components

  assertEquals(toClosure({ schemas, names: ['Lone'] }), ['Lone'])
  assertEquals(toClosure({ schemas, names: ['Pet'] }), ['Pet', 'Owner'])
  // The trap: Dog is only in the mapping.
  assertEquals(toClosure({ schemas, names: ['Animal'] }), ['Animal', 'Cat', 'Dog'])
  // A reference to a component that the document does not have stays: the run reports it.
  assertEquals(toClosure({ schemas: { A: ref('Gone') }, names: ['A'] }), ['A', 'Gone'])
})

Deno.test('toComponentDocument - one component, what it refers to, and no operation', () => {
  assertEquals(toComponentDocument({ document: small, component: 'Pet' }), {
    openapi: '3.0.3',
    tags: [],
    paths: {},
    components: { schemas: { Pet: small.components.schemas.Pet, Owner: small.components.schemas.Owner } }
  })
})

Deno.test('toSubjects - each component for a model generator, each operation for an operation generator, and none for another type', () => {
  assertEquals(
    toSubjects({ document: small, type: 'model' }).map(({ name }) => name),
    ['Pet', 'Owner', 'Animal', 'Cat', 'Dog', 'Lone']
  )

  const operations = toSubjects({ document: small, type: 'oasOperation' })

  // The trap: `parameters` of a path item is not a method.
  assertEquals(
    operations.map(({ name }) => name),
    ['GET /pets', 'POST /pets', 'DELETE /pets/{id}']
  )
  // Each component stays: a generator that inserts models writes only those the operation uses.
  // The trap: what the path declares for each of its operations stays too, and only the other method goes.
  assertEquals(operations[1].document, {
    ...small,
    paths: { '/pets': { parameters: [{ name: 'shop', in: 'query' }], summary: 'Pets', post: { responses: {} } } }
  })
  // The fixture has no subject for a webhook entry.
  assertEquals(toSubjects({ document: small, type: 'webhook' }), [])
  assertEquals(['model', 'oasOperation', 'webhook'].map(hasSubjects), [true, true, false])
})

Deno.test('toComponentFiles - the files with the name of the component, in the form of any language', () => {
  const paths = [
    'out/types/int32Integer.generated.ts',
    'out/int_32_integer.generated.go',
    'out/com/example/Int32Integer.generated.kt',
    'out/typed_dicts/int_32_integer_typed_dict.py',
    'out/types/integerEnum.generated.ts',
    // The trap: the folder has the name, and the file does not.
    'out/int32Integer/index.generated.ts'
  ]

  assertEquals(toComponentFiles({ component: 'Int32Integer', paths }), paths.slice(0, 4))
})

const NO_TYPES: Fallbacks = { types: [], values: [] }

const count = (folder: string, lines: string[]): number =>
  countFallbacks({ text: lines.join('\n'), fallbacks: setups[folder]?.fallbacks ?? NO_TYPES })

Deno.test('countFallbacks - the fallback type of each language counts where it is a type', () => {
  assertEquals(count('gen-typescript', ['export type A = {a?: unknown, [key: string]: unknown, b: Array<unknown>};']), 3)
  assertEquals(
    count('gen-arktype', ['export const a = type({ "a?": "unknown", b: "unknown[]", "[string]": "unknown" });']),
    3
  )
  assertEquals(count('gen-zod', ['export const a = z.object({a: z.unknown(), b: z.array(z.unknown())});']), 2)
  assertEquals(count('gen-valibot', ['export const a = v.object({a: v.unknown()});']), 1)
  assertEquals(count('gen-effect-schema', ['export const A = Schema.Struct({a: Schema.Unknown});']), 1)
  assertEquals(
    count('gen-pydantic', [
      'type A = object',
      '    a: dict[str, object] | None = None',
      '    b: list[object]',
      '    c: str | object'
    ]),
    4
  )
  assertEquals(count('gen-typeddict', ['A = TypedDict("A", {"class": "object", "b": NotRequired["object"]})']), 2)
  assertEquals(
    count('gen-go-json', ['type A = any', '\tB map[string]any `json:"b"`', '\tC []json.RawMessage `json:"c"`']),
    3
  )
  assertEquals(
    count('gen-kotlin-jackson', ['typealias A = Any?', '    val b: Map<String, Any?>? = null,', '    val c: JsonNode,']),
    3
  )
})

Deno.test('countFallbacks - the same word as a value, a name, an import or a comment does not count', () => {
  assertEquals(count('gen-typescript', ["export type A = {unknown?: 'unknown' | 'known', unknownFields: string};"]), 0)
  assertEquals(count('gen-typescript', ['/**', ' * The state is unknown.', ' */', '// unknown']), 0)
  assertEquals(count('gen-arktype', [`export const a = type({ unknown: "'unknown'", "unknown?": "string" });`]), 0)
  assertEquals(count('gen-zod', ['export const a = z.object({unknown: z.literal("unknown")});']), 0)
  assertEquals(
    count('gen-pydantic', [
      '    """An object, or no object."""',
      '    object_: str = Field(validation_alias="object", serialization_alias="object")'
    ]),
    0
  )
  assertEquals(count('gen-typeddict', ['A = TypedDict("A", {"object": "str", "b": "str"})']), 0)
  assertEquals(
    count('gen-go-json', ['// any value', '\tAny string `json:"any"`', '\tB string `json:"any,omitzero"`']),
    0
  )
  assertEquals(
    count('gen-kotlin-jackson', ['import com.fasterxml.jackson.databind.JsonNode', '    val any: String,']),
    0
  )
})

Deno.test('countFallbacks - a value of an enum and the prose of a docstring are not types', () => {
  assertEquals(count('gen-typescript', ["export type A = 'an unknown error' | 'unknown' | 'any';"]), 0)
  assertEquals(count('gen-arktype', [`export const a = type("'an unknown error' | 'some unknown kind'");`]), 0)
  assertEquals(
    count('gen-pydantic', [
      'type A = Literal["an unknown error", "object", "state: object"]',
      '    """',
      '    A string, object or list.',
      '    The kind: object',
      '    """',
      '    a: dict[str, object]'
    ]),
    1
  )
  assertEquals(
    count('gen-typeddict', [
      'A = Literal["object", "state: object"]',
      'B = TypedDict("B", {"class": "object"})',
      '"""A string, object or list. The kind: object"""'
    ]),
    1
  )
})

Deno.test('countFallbacks - a string enum with the value `object` and a docstring on one line are not types', () => {
  assertEquals(count('gen-pydantic', ['    type: Literal["object", "array"]']), 0)
  assertEquals(count('gen-pydantic', ['    """Possible values: object, array."""']), 0)
  assertEquals(count('gen-typeddict', ['    type: Literal["object", "array"]']), 0)
  assertEquals(count('gen-typeddict', ['    """Possible values: object, array."""']), 0)
})

Deno.test('countFallbacks - a pattern keeps its own flags', () => {
  const fallbacks: Fallbacks = { types: [/\bany\b/i], values: [] }

  assertEquals(countFallbacks({ text: 'a: Any, b: any, c: ANY', fallbacks }), 3)
})

Deno.test('countFallbacks - another spelling of the top type of a language is a fallback too', () => {
  assertEquals(count('gen-typescript', ['export type A = {a: any, b: Array<any>};']), 2)
  assertEquals(count('gen-zod', ['export const a = z.object({a: z.any()});']), 1)
  assertEquals(count('gen-valibot', ['export const a = v.object({a: v.any()});']), 1)
  assertEquals(count('gen-effect-schema', ['export const A = Schema.Struct({a: Schema.Any});']), 1)
  assertEquals(count('gen-pydantic', ['    a: dict[str, Any]', '    b: Any']), 2)
  assertEquals(count('gen-go-json', ['\tA interface{} `json:"a"`']), 1)
  assertEquals(count('gen-kotlin-jackson', ['    val a: Map<String, Any>,', '    val b: JsonElement,']), 2)
})

Deno.test('toModelSetup - a model generator with no fallback types is an error, and an operation generator has none', () => {
  const fallbacks: Fallbacks = { types: [/unknown/], values: [] }

  assertEquals(
    toModelSetup({ folder: 'gen-a', entry: { id: 'a', type: 'model' }, setup: { check: 'deno', fallbacks } }),
    { check: 'deno', fallbacks }
  )
  assertEquals(
    toModelSetup({ folder: 'gen-a', entry: { id: 'a', type: 'oasOperation' }, setup: { fallbacks } }),
    { check: undefined, fallbacks: undefined }
  )
  assertThrows(
    () => toModelSetup({ folder: 'gen-a', entry: { id: 'a', type: 'model' }, setup: { check: 'deno' } }),
    Error,
    "'gen-a' is a model generator with no `fallbacks`"
  )
})

Deno.test('toFallbackTypes - the fallback types in the output of each document', () => {
  const fallbacks: Fallbacks = { types: [/\bunknown\b/], values: [] }

  assertEquals(
    toFallbackTypes({
      runs: [
        { path: 'a.json', artifacts: { 'a.ts': 'type A = unknown\ntype B = unknown\n', 'b.ts': 'type C = unknown' } },
        { path: 'b.json', artifacts: { 'c.ts': 'type D = string' } }
      ],
      fallbacks
    }),
    { 'a.json': 3, 'b.json': 0 }
  )
  // The trap: a blank line or a comment more in the output changes nothing.
  assertEquals(
    toFallbackTypes({ runs: [{ path: 'a.json', artifacts: { 'a.ts': '// unknown\n\ntype A = unknown\n\n' } }], fallbacks }),
    { 'a.json': 1 }
  )
  assertEquals(toFallbackTypes({ runs: [], fallbacks }), {})
})

Deno.test('toOutcome - failed, skipped, as a fallback, or rendered', () => {
  const fallbacks: Fallbacks = { types: [/\bunknown\b/], values: [] }
  const artifacts = {
    'out/pet.generated.ts': 'export type Pet = {owner: Owner}',
    'out/owner.generated.ts': 'export type Owner = unknown'
  }

  assertEquals(toOutcome({ name: 'Pet', artifacts: undefined, buckets: ['clash'], fallbacks }), {
    name: 'Pet',
    state: 'failed',
    buckets: ['clash']
  })
  // The trap: the file of a component that Pet refers to has the fallback, and the file of Pet has none.
  assertEquals(toOutcome({ name: 'Pet', artifacts, buckets: [], fallbacks }).state, 'rendered')
  assertEquals(toOutcome({ name: 'Owner', artifacts, buckets: [], fallbacks }).state, 'fallback')
  assertEquals(toOutcome({ name: 'Cat', artifacts, buckets: [], fallbacks }), {
    name: 'Cat',
    state: 'failed',
    buckets: [NO_FILE]
  })
  // A model generator takes every component: a run with no file at all is failed, and not skipped.
  assertEquals(toOutcome({ name: 'Pet', artifacts: {}, buckets: [], fallbacks }), {
    name: 'Pet',
    state: 'failed',
    buckets: [NO_FILE]
  })
  // An operation generator: no file is read, any file is the subject's, and no file at all is skipped.
  assertEquals(toOutcome({ name: 'GET /pets', artifacts, buckets: [], fallbacks: undefined }).state, 'rendered')
  assertEquals(toOutcome({ name: 'GET /pets', artifacts: {}, buckets: [], fallbacks: undefined }).state, 'skipped')
})

const toCoverage = (override: Partial<CoverageRecord> = {}): CoverageRecord => ({
  subjects: 5,
  skipped: [],
  rendered: 3,
  fallback: ['NoType'],
  failed: { SelfCycle: ['recursive'] },
  fixture: [],
  compile: [],
  fallbackTypes: { 'a.json': 4, 'b.json': 6 },
  ...override
})

Deno.test('toCoverageRecord - the counts and the names of the outcomes', () => {
  assertEquals(
    toCoverageRecord({
      outcomes: [
        { name: 'A', state: 'rendered' },
        { name: 'B', state: 'rendered' },
        { name: 'C', state: 'rendered' },
        { name: 'NoType', state: 'fallback' },
        { name: 'SelfCycle', state: 'failed', buckets: ['recursive'] },
        { name: 'Other', state: 'skipped' }
      ],
      fixture: [],
      compile: [],
      fallbackTypes: { 'a.json': 4, 'b.json': 6 }
    }),
    toCoverage({ skipped: ['Other'] })
  )
})

Deno.test('toCoverageRegressions - fewer rendered, a new fallback, a new failure, a new skip, a new compile error and more fallback types are worse', () => {
  const then = toCoverage()

  assertEquals(toCoverageRegressions({ folder: 'gen-a', then, now: then }), [])
  // Better in each number.
  assertEquals(
    toCoverageRegressions({
      folder: 'gen-a',
      then,
      now: toCoverage({
        rendered: 5,
        fallback: [],
        failed: {},
        fallbackTypes: { 'a.json': 4, 'b.json': 5 }
      })
    }),
    []
  )
  assertEquals(
    toCoverageRegressions({
      folder: 'gen-a',
      then,
      now: toCoverage({
        rendered: 2,
        fallback: ['NoType', 'PlainUnion'],
        failed: { SelfCycle: ['recursive'], CycleFirst: ['recursive', 'clash'] },
        skipped: ['GET /pets'],
        fixture: ['Registered definition mismatch'],
        compile: ['TS2304 Cannot find name'],
        fallbackTypes: { 'a.json': 5, 'b.json': 6 }
      })
    }),
    [
      'gen-a: coverage rendered 2 of 5, and the record has 3',
      'gen-a: new as a fallback in coverage: PlainUnion',
      'gen-a: new as failed in coverage: CycleFirst: recursive; clash',
      'gen-a: new as skipped in coverage: GET /pets',
      'gen-a: new in the run of the whole fixture: Registered definition mismatch',
      'gen-a: new in the compile of the fixture: TS2304 Cannot find name',
      'gen-a: 5 fallback types in a.json, and the record has 4'
    ]
  )
})

Deno.test('toCoverageRegressions - a subject that failed before and now fails for another reason is worse', () => {
  const then = toCoverage()

  assertEquals(
    toCoverageRegressions({ folder: 'gen-a', then, now: toCoverage({ failed: { SelfCycle: ['crash'] } }) }),
    ['gen-a: new for SelfCycle, which failed before, in coverage: crash']
  )
  // One of two buckets gone is not worse.
  assertEquals(
    toCoverageRegressions({
      folder: 'gen-a',
      then: toCoverage({ failed: { SelfCycle: ['recursive', 'clash'] } }),
      now: then
    }),
    []
  )
})

Deno.test('toCoverageRegressions - a fault that only the run of the whole fixture has is worse', () => {
  // The trap: each subject still completes, so nothing else in the record changes.
  assertEquals(
    toCoverageRegressions({ folder: 'gen-a', then: toCoverage(), now: toCoverage({ fixture: ['two names clash'] }) }),
    ['gen-a: new in the run of the whole fixture: two names clash']
  )
  assertEquals(
    toCoverageRegressions({ folder: 'gen-a', then: toCoverage({ fixture: ['two names clash'] }), now: toCoverage() }),
    []
  )
})

Deno.test('toCoverageRegressions - a document is compared only with itself', () => {
  const then = toCoverage({ fallbackTypes: { 'a.json': 4, 'b.json': 1 } })

  // The trap: a run that is fixed brings a new document into the count and pushes another out. The sum is higher and nothing is worse.
  assertEquals(
    toCoverageRegressions({ folder: 'gen-a', then, now: toCoverage({ fallbackTypes: { 'new.json': 90, 'a.json': 4 } }) }),
    []
  )
  assertEquals(
    toCoverageRegressions({ folder: 'gen-a', then, now: toCoverage({ fallbackTypes: { 'new.json': 0, 'a.json': 5 } }) }),
    ['gen-a: 5 fallback types in a.json, and the record has 4']
  )
  // The compile of the fixture is not compared when the record does not have it.
  assertEquals(
    toCoverageRegressions({
      folder: 'gen-a',
      then: toCoverage({ compile: null }),
      now: toCoverage({ compile: ['new'] })
    }),
    []
  )
})

const withCoverage = (coverage: CoverageRecord | null): ScorecardRecord =>
  toRecord({ 'gen-a': { ...toGenerator('typescript', []), coverage } })

Deno.test('toRegressions - the coverage stage is compared when both have it', () => {
  assertEquals(toRegressions(withCoverage(toCoverage()), withCoverage(toCoverage({ rendered: 1 }))), [
    'gen-a: coverage rendered 1 of 5, and the record has 3'
  ])
  assertEquals(toRegressions(withCoverage(null), withCoverage(toCoverage({ rendered: 1 }))), [])
  assertEquals(toRegressions(withCoverage(toCoverage()), withCoverage(null)), [])
})

Deno.test('toUpdated - a coverage stage that did not run stays, and so does the compile of the fixture', () => {
  const recorded = withCoverage(toCoverage({ compile: ['old'] }))

  assertEquals(
    toUpdated(recorded, withCoverage(null)).generators['gen-a'].coverage,
    recorded.generators['gen-a'].coverage
  )
  assertEquals(
    toUpdated(recorded, withCoverage(toCoverage({ rendered: 4, compile: null }))).generators['gen-a'].coverage,
    toCoverage({ rendered: 4, compile: ['old'] })
  )
})

Deno.test('toStages - the run stage always runs, and a name that is not a stage is an error', () => {
  assertEquals(toStages(undefined), ['run', 'compile', 'coverage'])
  assertEquals(toStages('run'), ['run'])
  assertEquals(toStages('coverage'), ['run', 'coverage'])
  assertEquals(toStages('coverage,compile'), ['run', 'compile', 'coverage'])
  assertThrows(() => toStages('run,coverge'), Error, "'coverge' is not a stage")
})

Deno.test('toCoverageCells - rendered, as a fallback, failed and the fallback types in the documents', () => {
  assertEquals(toCoverageCells(toCoverage()), ['3 of 5', '1', '1', '10 in 2'])
  assertEquals(toCoverageCells(toCoverage({ fallbackTypes: null })), ['3 of 5', '1', '1', '-'])
  assertEquals(toCoverageCells(null), ['-', '-', '-', '-'])
})

Deno.test('toPlainName - two names that differ only in case and separators are one name', () => {
  assertEquals(['Pet_Owner', 'petOwner', 'pet-owner'].map(toPlainName), ['petowner', 'petowner', 'petowner'])
  // The trap: neither name starts with the other until the separators are gone.
  assertEquals(toPlainName('PetOwnerList').startsWith(toPlainName('Pet_Owner')), true)
})

Deno.test('the fixture - no component has a name that another starts with, so a file has one component', async () => {
  const fixture: unknown = JSON.parse(
    await Deno.readTextFile(new URL('../test-support/coverage.openapi.json', import.meta.url))
  )
  const names = toSubjects({ document: fixture, type: 'model' }).map(({ name }) => toPlainName(name))

  assertEquals(names.length, 41)
  assertEquals(
    names.filter(name => names.some(other => other !== name && other.startsWith(name))),
    []
  )
  assertEquals(
    toSubjects({ document: fixture, type: 'oasOperation' }).map(({ name }) => name),
    ['GET /pets', 'POST /pets', 'GET /pets/{petId}', 'DELETE /pets/{petId}', 'GET /owners/{ownerId}']
  )
})

Deno.test('countFallbacks - a fallback word in a comment at the end of a line does not count', () => {
  assertEquals(count('gen-typescript', ['export type A = string // or any value']), 0)
  assertEquals(count('gen-go-json', ['\tName string `json:"name"` // any name']), 0)
  assertEquals(count('gen-pydantic', ['    name: str  # any object']), 0)
  assertEquals(count('gen-typescript', ["export type A = unknown // 'a' value"]), 1)
})
