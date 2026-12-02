import { assertEquals } from '@std/assert'
import {
  BAR,
  countConcatenation,
  countImports,
  countTemplates,
  FIRST_RECORD,
  isAllowedOutside,
  isRouterShaped,
  listTemplates,
  scoreSource,
  toBarFaults,
  toDifferences,
  toGone,
  toGoneFaults,
  toLimitedScore,
  toQuality,
  toRefused,
  toRouter,
  toTable,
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

Deno.test('toRouter - a switch on the type of a schema that returns producers is the router, and its cases do not count toward the limit', () => {
  const [router] = scoreSource({ file: 'Value.ts', text: ROUTER })

  assertEquals(router.score, 4)
  assertEquals(isRouterShaped(router), true)
  assertEquals(toLimitedScore(router), 1)

  // The trap: a switch on something else is not the router, and its cases still do not count.
  const [other] = scoreSource({
    file: 'format.ts',
    text: `const toFormat = (format: string) => { switch (format) { case 'a': return 1; case 'b': return 2 } }`
  })

  assertEquals(isRouterShaped(other), false)
  assertEquals(toLimitedScore(other), 1)
})

const NEEDS_COERCION = `
export const needsCoercion = (schema: Schema): boolean => {
  switch (schema.type) {
    case 'ref':
      return needsCoercion(schema.resolve())
    case 'number':
    case 'integer':
    case 'boolean':
    case 'array':
      return true
    default:
      return false
  }
}
`

const SCHEME_KIND = `
export const toSchemeKind = (scheme: Scheme) => {
  switch (scheme.type) {
    case 'http':
      return new Http()
    case 'apiKey':
      return new ApiKey()
  }
}
`

Deno.test('toRouter - a generator has one router: a yes or no about a schema and a switch on another type are not it', () => {
  const second = ROUTER.replace('toValue', 'toOtherValue').replace(`case 'boolean':\n      return new C()`, '')
  const units = [
    ...scoreSource({ file: 'coercion.ts', text: NEEDS_COERCION }),
    ...scoreSource({ file: 'Schemes.ts', text: SCHEME_KIND }),
    ...scoreSource({ file: 'Other.ts', text: second }),
    ...scoreSource({ file: 'Value.ts', text: ROUTER })
  ]

  // The trap: `needsCoercion` has the most cases, and it is not the router.
  assertEquals(units.map(isRouterShaped), [false, false, true, true])
  assertEquals(toRouter(units)?.name, 'toValue')

  const quality = toQuality([
    { file: 'coercion.ts', text: NEEDS_COERCION },
    { file: 'Schemes.ts', text: SCHEME_KIND },
    { file: 'Other.ts', text: second },
    { file: 'Value.ts', text: ROUTER }
  ])

  assertEquals(quality.router, { name: 'Value.ts: toValue', score: 4 })
  assertEquals(quality.outsideClass, {
    allowed: 1,
    other: ['Other.ts: toOtherValue', 'Schemes.ts: toSchemeKind', 'coercion.ts: needsCoercion']
  })
})

Deno.test('isAllowedOutside - a function outside a class needs base.ts, enrichments.ts or mod.ts at the root, a type guard on raw input, the router or the static of core', () => {
  const helper = `export const toName = (name: string) => name.trim()`
  const guard = `export const isEntry = (value: unknown): value is Entry => typeof value === 'object'`
  const question = `export const isSealed = (schema: Schema): schema is Union => schema.type === 'union'`

  const allowed = (file: string, text: string): boolean[] => {
    const units = scoreSource({ file, text })

    return units.map(unit => isAllowedOutside({ unit, router: toRouter(units) }))
  }

  assertEquals(allowed('base.ts', helper), [true])
  assertEquals(allowed('enrichments.ts', helper), [true])
  assertEquals(allowed('mod.ts', helper), [true])
  assertEquals(allowed('names.ts', helper), [false])
  assertEquals(allowed('names.ts', guard), [true])
  assertEquals(allowed('Value.ts', ROUTER), [true])

  // The traps: a file of the same name in a folder below, and a type guard on a parsed schema.
  assertEquals(allowed('lib/base.ts', helper), [false])
  assertEquals(allowed('shape.ts', question), [false])
})

Deno.test('scoreSource - a static method is a function outside a class', () => {
  const units = scoreSource({
    file: 'Helpers.ts',
    text: `
      class Helpers {
        static render(name: string) { return name }
        static schemaToValueFn = (schema: Schema) => toValue(schema)
        static kind = 'helper'
        toString() { return '' }
      }
    `
  })

  assertEquals(
    units.map(unit => ({
      name: unit.name,
      outsideClass: unit.outsideClass,
      allowed: isAllowedOutside({ unit, router: undefined })
    })),
    [
      { name: 'Helpers.render', outsideClass: true, allowed: false },
      // Core calls `schemaToValueFn`, so that static has a reason.
      { name: 'Helpers.schemaToValueFn', outsideClass: true, allowed: true },
      { name: 'Helpers.toString', outsideClass: false, allowed: false }
    ]
  )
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

Deno.test('countConcatenation - another spelling of the same thing is counted too', () => {
  const counts = countConcatenation({
    file: 'a.ts',
    text: `
      class Lines {
        text: string
        lines: string[] = []
        constructor(parts: string[], sep: string) {
          this.text += parts[0]
          this.lines.push(parts[1])
          this.a = parts['join'](sep)
          this.b = Array.prototype.join.call(parts, sep)
          this.c = String(parts[0]).concat(parts[1])
          this.d = parts.reduce((left, right) => \`\${left}, \${right}\`)
          this.e = this.lines.join(sep)
        }
      }
    `
  })

  assertEquals(counts, { plus: 0, plusEquals: 1, join: 5, push: 1 })
})

Deno.test('countConcatenation - what is not a string, a key, a path put together again and the message of an error are not counted', () => {
  const counts = countConcatenation({
    file: 'a.ts',
    text: `
      class Steps {
        constructor(items: Step[], count: number, trail: string[], basePackage: string) {
          this.total = count + 1
          this.total += 2
          this.steps.push(new Step())
          this.names.push('first')
          this.all = items.concat(items)
          this.sum = items.reduce((sum, item) => sum + item.size, 0)
          this.seen = claims.has(trail.join('/'))
          claims.set(trail.join('/'), this)
          this.path = basePackage.split('.').join('/')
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

Deno.test('countTemplates - a template with text beside its interpolations counts outside toString() only', () => {
  // Inside `toString()`: nothing.
  assertEquals(countTemplates({ file: 'Entry.ts', text: PRODUCER }), 0)

  const text = `
    class Request {
      constructor({ method, url, name, value }: Args) {
        this.built = \`HttpClientRequest.\${method}(\${url})\`
        this.lines = \`first
second\`
        this.optional = \`\${value}.optional()\`
        this.same = \`\${value}\`
        this.separator = ',\\n  '
        this.seen = claims.get(\`\${url}\\u0000\${method}\`)
        this.claim = claims[\`\${url}:\${method}\`]
        throw new Error(\`\${method} \${url} has no body\`)
      }
    }
  `

  // Two interpolations, a newline, and one interpolation with text. A value alone, a separator, a key and a message are not code.
  assertEquals(listTemplates({ file: 'Request.ts', text }), [
    '`HttpClientRequest.${method}(${url})`',
    '`first\nsecond`',
    '`${value}.optional()`'
  ])
  // In `base.ts` a template builds a name or an export path: only the one with two lines counts.
  assertEquals(countTemplates({ file: 'base.ts', text }), 1)
  assertEquals(countTemplates({ file: 'lib/base.ts', text }), 3)
})

Deno.test('countTemplates - a template inside another counts in toString() too, and a wrap of the formatter inside an interpolation changes nothing', () => {
  const text = `
    class Fields {
      toString(): string {
        return \`{ \${this.items.map(item => \`\${item.key}: \${item.value}\`)} }\`
      }
      static toString(): string {
        return \`static \${1}\`
      }
    }
    class Wrapped {
      constructor(value: string) {
        this.same = \`\${
          value
        }\`
      }
    }
  `

  // The trap: a static `toString` is not the `toString()` of a producer.
  assertEquals(listTemplates({ file: 'Fields.ts', text }), ['`${item.key}: ${item.value}`', '`static ${1}`'])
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

  // A full specifier, a re-export of everything and an `import(` are imports of the root too.
  assertEquals(
    countImports({
      file: 'core.ts',
      text: `import { a } from 'jsr:@skmtc/core@0.64.0'\nexport * from '@skmtc/core'\nconst b = await import('@skmtc/core')\nimport { List } from 'jsr:@skmtc/core@0.64.0/List'`
    }),
    { barrel: 3, ownPath: 1 }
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
    router: { name: 'Value.ts: toValue', score: 4 },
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
  router: null,
  outsideClass: { allowed: 3, other: [] },
  concatenation: { plus: 0, plusEquals: 0, join: 0, push: 0 },
  templates: 0,
  imports: { barrel: 0, ownPath: 4 },
  ...changes
})

const toRecord = (generators: Record<string, GeneratorQuality>): QualityRecord => ({ generators })

Deno.test('toDifferences - a number that is not the one of the record is named, up or down, and so is a generator with no record', () => {
  const recorded = toRecord({ 'gen-a': toGenerator(), 'gen-b': toGenerator({ templates: 3 }), 'gen-d': toGenerator() })

  const current = toRecord({
    'gen-a': toGenerator({ mean: 1.6, concatenation: { plus: 0, plusEquals: 0, join: 2, push: 0 } }),
    'gen-b': toGenerator({ templates: 2 }),
    'gen-c': toGenerator(),
    'gen-d': toGenerator()
  })

  assertEquals(toDifferences(recorded, current), [
    'gen-a: mean is 1.60, and the record has 1.50',
    'gen-a: `.join(` is 2, and the record has 0',
    'gen-b: templates is 2, and the record has 3',
    'gen-c: not in the record'
  ])
})

Deno.test('toDifferences - one function outside a class in place of another, and another router with the same score, are differences', () => {
  const recorded = toRecord({
    'gen-a': toGenerator({ outsideClass: { allowed: 3, other: ['a.ts: toA'] } }),
    'gen-b': toGenerator({ router: { name: 'Value.ts: toValue', score: 9 } })
  })

  const current = toRecord({
    'gen-a': toGenerator({ outsideClass: { allowed: 3, other: ['b.ts: toB'] } }),
    'gen-b': toGenerator({ router: { name: 'coercion.ts: needsCoercion', score: 9 } })
  })

  assertEquals(toDifferences(recorded, current), [
    'gen-a: a function outside a class that the record does not have: b.ts: toB',
    'gen-b: the record is not what the source gives'
  ])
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
        templates: 1,
        imports: { barrel: 5, ownPath: 0 }
      })
    ),
    [
      'mean complexity is 3.01, and the bar is 3',
      '1 functions are over 10',
      'functions outside a class with no reason: a.ts: toA, b.ts: toB',
      '3 places build a string by concatenation',
      '1 template literals hold code outside toString()',
      '5 imports are from the root of @skmtc/core'
    ]
  )
})

Deno.test('toRefused - the bar is for each generator that is not of the first record, whatever its record says', () => {
  const below = toGenerator({ over: 2 })

  assertEquals(FIRST_RECORD.has('gen-zod'), true)
  assertEquals(toRefused(toRecord({ 'gen-zod': below, 'gen-new': below, 'gen-good': toGenerator() })), [
    'gen-new: 2 functions are over 10 (the bar)'
  ])
})

Deno.test('toTable - one row for each generator, and no router is a dash', () => {
  const rows = toTable(
    toRecord({ 'gen-a': toGenerator({ router: { name: 'Value.ts: toValue', score: 14 }, mean: 2 }), 'gen-b': toGenerator() })
  ).split('\n')

  assertEquals(rows.length, 4)
  assertEquals(rows[2], '| gen-a | 10 | 2.00 | 4 | 0 | 14 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 |')
  assertEquals(rows[3], '| gen-b | 10 | 1.50 | 4 | 0 | - | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 |')
})

Deno.test('countConcatenation - a callback that returns a string does not make the function around it one that returns a string', () => {
  const counts = countConcatenation({
    file: 'a.ts',
    text: `
      class A {
        constructor(items: string[]) {
          const names = items.map(item => { return \`\${item}\` })
          this.lines.push('first')
        }
      }
    `
  })

  assertEquals(counts.push, 0)
})

Deno.test('countConcatenation - a `+=` with a `+` on its right is one concatenation', () => {
  const counts = countConcatenation({
    file: 'a.ts',
    text: `const f = (b: string): string => { let t = ''; t += 'a' + b; return t }`
  })

  assertEquals(counts, { plus: 0, plusEquals: 1, join: 0, push: 0 })
})

Deno.test('countConcatenation - only a throw and the message of an error or of invariant( are left out', () => {
  const count = (text: string): number => countConcatenation({ file: 'a.ts', text }).plus

  // The trap: a name that ends in `Error` is not an error.
  assertEquals(count(`const f = () => Effect.mapError(x, e => 'code ' + e + ';')`), 1)
  assertEquals(count(`const f = () => app.onError(e => 'code ' + e)`), 1)
  assertEquals(count(`const f = () => new ApiError({ body: 'code ' + e })`), 1)
  assertEquals(count(`const f = () => { throw new ApiError('no ' + e) }`), 0)
  assertEquals(count(`const f = () => new Error('no ' + e)`), 0)
  assertEquals(count(`const f = () => new TypeError('no ' + e)`), 0)
  assertEquals(count(`const f = () => invariant(ok, 'no ' + e)`), 0)
  assertEquals(count(`const f = () => assert(ok, 'no ' + e)`), 0)
  // The first argument of `invariant(` is not its message.
  assertEquals(count(`const f = () => invariant('a' + e === name, 'no name')`), 1)
})

Deno.test('countTemplates - an escaped newline counts the same with and without an interpolation', () => {
  assertEquals(countTemplates({ file: 'a.ts', text: 'const a = `x\\ny`' }), 1)
  assertEquals(countTemplates({ file: 'a.ts', text: 'const a = `${x}\\ny`' }), 1)
})

Deno.test('toGone - a name of the record or of the first record with no folder', () => {
  assertEquals(toGone({ names: ['gen-a', 'gen-foo'], folders: ['gen-a', 'gen-b'] }), ['gen-foo'])
  assertEquals(toGone({ names: [], folders: ['gen-a'] }), [])
})

Deno.test('toGoneFaults - a generator that was removed keeps no record and no place in the first record', () => {
  // The trap: with the old entry, a new generator with the same name would skip the bar.
  assertEquals(toGoneFaults({ recorded: ['gen-a', 'gen-foo'], first: ['gen-a', 'gen-foo'], folders: ['gen-a'] }), [
    'gen-foo: the record has it, and no generator has that folder. Run `deno task quality --update`.',
    'gen-foo: `FIRST_RECORD` in .scripts/quality.ts has it, and no generator has that folder. Remove it there.'
  ])
  assertEquals(toGoneFaults({ recorded: ['gen-a'], first: ['gen-a'], folders: ['gen-a', 'gen-new'] }), [])
})

Deno.test('countConcatenation - a push onto a `string[]` that no `.join(` puts together holds names, not code', () => {
  const counts = countConcatenation({
    file: 'a.ts',
    text: `
      class Names {
        constructor(items: Item[]) {
          const names: string[] = []
          for (const item of items) names.push(item.name)
          this.names = names
        }
      }
    `
  })

  assertEquals(counts.push, 0)
})

Deno.test('countTemplates - a template that builds a name or a path is not code', () => {
  const text = `
    class Endpoint {
      constructor(name: string, folder: string) {
        this.params = \`\${name}Params\`
        this.key = \`\${folder}_\${name}\`
        this.path = \`@/\${folder}/\${name}.ts\`
        this.call = \`\${name}.optional()\`
        this.access = \`\${name}.Null\`
      }
    }
  `

  assertEquals(listTemplates({ file: 'Endpoint.ts', text }), ['`${name}.optional()`', '`${name}.Null`'])
})
