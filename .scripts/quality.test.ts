import { assertEquals } from '@std/assert'
import {
  BAR,
  countConcatenation,
  countImports,
  countTemplates,
  isAllowedOutside,
  isRouter,
  scoreSource,
  toBarFaults,
  toLimitedScore,
  toQuality,
  toRefused,
  toRegressions,
  toTable,
  toUpdated,
  type GeneratorQuality,
  type QualityRecord
} from './quality.ts'

const PRODUCER = `
import type { GenerateContextType } from '@skmtc/core'
import { List } from '@skmtc/core/List'

export class Entry {
  name: string

  constructor({ name, fallback }: { name?: string; fallback: string }) {
    this.name = name ?? fallback
  }

  toString(): string {
    return \`\${this.name}: params.\${this.name}\`
  }
}
`

const ROUTER = `
export const toValue = (schema: Schema) => {
  switch (schema.type) {
    case 'string':
      return new A()
    case 'number':
      return new B()
    case 'boolean':
      return new C()
    default:
      throw new Error('no ' + schema.type)
  }
}
`

Deno.test('scoreSource - a score is 1 plus one for each branch, and a callback counts toward the function around it', () => {
  const units = scoreSource({
    file: 'a.ts',
    text: `
      const pick = (items: string[], strict: boolean) => {
        if (strict && items.length > 0) {
          return items.filter(item => (item ? true : false))
        }
        return []
      }
      const LIMIT = 3
      const mode = Deno.args.length > 0 ? 'some' : 'none'
    `
  })

  // The trap: `LIMIT` has no branch, so it is no unit. `mode` branches, so it is one.
  assertEquals(
    units.map(({ name, score, outsideClass }) => ({ name, score, outsideClass })),
    [
      { name: 'pick', score: 4, outsideClass: true },
      { name: 'mode', score: 2, outsideClass: false }
    ]
  )
})

Deno.test('scoreSource - a method is inside a class, with the name of its class', () => {
  const units = scoreSource({ file: 'Entry.ts', text: PRODUCER })

  assertEquals(
    units.map(({ name, score, outsideClass }) => ({ name, score, outsideClass })),
    [
      { name: 'Entry.constructor', score: 2, outsideClass: false },
      { name: 'Entry.toString', score: 1, outsideClass: false }
    ]
  )
})

Deno.test('isRouter - a switch on a type is the router, and its cases do not count toward the limit', () => {
  const [router] = scoreSource({ file: 'Value.ts', text: ROUTER })

  assertEquals(router.score, 4)
  assertEquals(isRouter(router), true)
  assertEquals(toLimitedScore(router), 1)

  // The trap: a switch on something else is not the router, and its cases still do not count.
  const [other] = scoreSource({
    file: 'format.ts',
    text: `const toFormat = (format: string) => { switch (format) { case 'a': return 1; case 'b': return 2 } }`
  })

  assertEquals(isRouter(other), false)
  assertEquals(toLimitedScore(other), 1)
})

Deno.test('isAllowedOutside - a function outside a class needs base.ts, enrichments.ts, mod.ts, a type guard or the router', () => {
  const helper = `export const toName = (name: string) => name.trim()`
  const guard = `export const isEntry = (value: unknown): value is Entry => typeof value === 'object'`

  const allowed = (file: string, text: string): boolean[] => scoreSource({ file, text }).map(isAllowedOutside)

  assertEquals(allowed('base.ts', helper), [true])
  assertEquals(allowed('nested/enrichments.ts', helper), [true])
  assertEquals(allowed('mod.ts', helper), [true])
  assertEquals(allowed('names.ts', helper), [false])
  assertEquals(allowed('names.ts', guard), [true])
  assertEquals(allowed('Value.ts', ROUTER), [true])
})

Deno.test('countConcatenation - each way to build a string by hand is counted', () => {
  const counts = countConcatenation({
    file: 'a.ts',
    text: `
      const render = (names: string[]): string => {
        const lines = []
        let text = ''
        lines.push(\`const \${names[0]}\`)
        text += names[0]
        text += ';'
        return 'export ' + text + '\\n' + lines.join('\\n')
      }
    `
  })

  // The chain of three `+` is one concatenation.
  assertEquals(counts, { plus: 1, plusEquals: 2, join: 1, push: 1 })
})

Deno.test('countConcatenation - what is not a string, and the message of an error, are not counted', () => {
  const counts = countConcatenation({
    file: 'a.ts',
    text: `
      class Steps {
        constructor(items: Step[], count: number) {
          this.total = count + 1
          this.total += 2
          this.steps.push(new Step())
          this.names.push('first')
          if (items.length === 0) {
            throw new Error('no steps for ' + count + ': ' + items.join(', '))
          }
          invariant(count > 0, 'count is ' + count)
        }
      }
    `
  })

  // The trap: the push of a string is in a constructor, which returns no string.
  assertEquals(counts, { plus: 0, plusEquals: 0, join: 0, push: 0 })
})

Deno.test('countTemplates - a template with code counts outside toString() only', () => {
  // Inside `toString()`: nothing.
  assertEquals(countTemplates({ file: 'Entry.ts', text: PRODUCER }), 0)

  const text = `
    class Request {
      constructor({ method, url, name }: Args) {
        this.built = \`HttpClientRequest.\${method}(\${url})\`
        this.lines = \`first
second\`
        this.alias = \`\${name}Type\`
        throw new Error(\`\${method} \${url} has no body\`)
      }
    }
  `

  // Two interpolations, and a newline. One interpolation on one line is not code, and a message is not either.
  assertEquals(countTemplates({ file: 'Request.ts', text }), 2)
  // In `base.ts` a template builds a name or an export path.
  assertEquals(countTemplates({ file: 'base.ts', text }), 0)
})

Deno.test('countImports - the root of core and a path of its own are two counts', () => {
  assertEquals(countImports({ file: 'Entry.ts', text: PRODUCER }), { barrel: 1, ownPath: 1 })

  // The trap: another package whose name starts the same is not core.
  assertEquals(
    countImports({
      file: 'a.ts',
      text: `import { a } from '@skmtc/core-extras'\nexport { b } from '@skmtc/core'\nimport c from './c.ts'`
    }),
    { barrel: 1, ownPath: 0 }
  )
})

Deno.test('toQuality - the numbers of a generator, over its files', () => {
  const quality = toQuality([
    { file: 'Entry.ts', text: PRODUCER },
    { file: 'Value.ts', text: ROUTER },
    { file: 'names.ts', text: `export const toName = (name: string) => (name === '' ? 'x' : name)` }
  ])

  assertEquals(quality, {
    functions: 4,
    // (2 + 1 + 4 + 2) / 4
    mean: 2.25,
    max: 2,
    over: 0,
    router: 4,
    outsideClass: { allowed: 1, other: ['names.ts: toName'] },
    concatenation: { plus: 0, plusEquals: 0, join: 0, push: 0 },
    templates: 0,
    imports: { barrel: 1, ownPath: 1 }
  })
})

const toGenerator = (changes: Partial<GeneratorQuality> = {}): GeneratorQuality => ({
  functions: 10,
  mean: 1.5,
  max: 4,
  over: 0,
  router: 0,
  outsideClass: { allowed: 3, other: [] },
  concatenation: { plus: 0, plusEquals: 0, join: 0, push: 0 },
  templates: 0,
  imports: { barrel: 0, ownPath: 4 },
  ...changes
})

const toRecord = (generators: Record<string, GeneratorQuality>): QualityRecord => ({ generators })

Deno.test('toRegressions - a number that went up is worse, and a generator with no record is named', () => {
  const recorded = toRecord({ 'gen-a': toGenerator(), 'gen-b': toGenerator({ templates: 3 }) })

  const current = toRecord({
    'gen-a': toGenerator({ mean: 1.6, concatenation: { plus: 0, plusEquals: 0, join: 2, push: 0 } }),
    'gen-b': toGenerator({ templates: 2 }),
    'gen-c': toGenerator()
  })

  assertEquals(toRegressions(recorded, current), [
    'gen-a: mean complexity is 1.6, and the record has 1.5',
    'gen-a: `.join(` is 2, and the record has 0',
    'gen-c: not in the record'
  ])
})

Deno.test('toRegressions - more functions, a longer router and more imports by path are not worse', () => {
  const recorded = toRecord({ 'gen-a': toGenerator() })

  const current = toRecord({
    'gen-a': toGenerator({
      functions: 12,
      router: 17,
      outsideClass: { allowed: 5, other: [] },
      imports: { barrel: 0, ownPath: 9 }
    })
  })

  assertEquals(toRegressions(recorded, current), [])
})

Deno.test('toBarFaults - a generator at the bar has no fault, and each number over it is one', () => {
  assertEquals(toBarFaults(toGenerator({ mean: BAR.mean })), [])

  assertEquals(
    toBarFaults(
      toGenerator({
        mean: 3.01,
        over: 1,
        outsideClass: { allowed: 3, other: ['a.ts: toA', 'b.ts: toB'] },
        concatenation: { plus: 1, plusEquals: 0, join: 2, push: 0 },
        imports: { barrel: 5, ownPath: 0 }
      })
    ),
    [
      'mean complexity is 3.01, and the bar is 3',
      '1 functions are over 10',
      'functions outside a class with no reason: a.ts: toA, b.ts: toB',
      '3 places build a string by concatenation',
      '5 imports are from the root of @skmtc/core'
    ]
  )
})

Deno.test('toRefused - the bar is for a generator with no record only', () => {
  const below = toGenerator({ over: 2 })

  assertEquals(
    toRefused(toRecord({ 'gen-old': below }), toRecord({ 'gen-old': below, 'gen-new': below, 'gen-good': toGenerator() })),
    ['gen-new: 2 functions are over 10']
  )
})

Deno.test('toUpdated - a generator that did not run keeps its entry, and the folders are in order', () => {
  const updated = toUpdated(
    toRecord({ 'gen-b': toGenerator(), 'gen-c': toGenerator({ mean: 2 }) }),
    toRecord({ 'gen-c': toGenerator({ mean: 1 }), 'gen-a': toGenerator() })
  )

  assertEquals(Object.keys(updated.generators), ['gen-a', 'gen-b', 'gen-c'])
  assertEquals(updated.generators['gen-c'].mean, 1)
})

Deno.test('toTable - one row for each generator, and no router is a dash', () => {
  const rows = toTable(toRecord({ 'gen-a': toGenerator({ router: 14, mean: 2 }), 'gen-b': toGenerator() })).split('\n')

  assertEquals(rows.length, 4)
  assertEquals(rows[2], '| gen-a | 10 | 2.00 | 4 | 0 | 14 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 |')
  assertEquals(rows[3], '| gen-b | 10 | 1.50 | 4 | 0 | - | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 |')
})
