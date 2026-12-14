/**
 * The ground-truth gate for cycles: emit every recursive shape, compile it
 * against Effect, and load each file first, the barrel included. A pinned
 * string is just as happy to pin output that cannot type-check or that
 * throws when its module loads.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write/run/net, which
 * the default test task does not grant.
 */
import { assertEquals } from '@std/assert'
import {
  additionalPropertiesCases,
  additionalPropertiesDocument,
  awkwardNamesDocument,
  checkGenerated,
  cycleDocument,
  emptyEnumDocument,
  patternDocument,
  cakeShopMainDocument,
  runE2eFixture,
  stringFormatCases,
  stringFormatDocument,
} from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { effectSchemaEntry } from '../src/mod.ts'

/** The Effect the output is checked against: `Schema.Codec` is Effect 4. */
const EFFECT = 'npm:effect@4.1.4'

/**
 * Reads each named property as its own type, and checks every case of
 * `additionalPropertiesCases`. Loading it throws on the first case Effect
 * gets wrong.
 */
const additionalPropertiesConsumer = `import { Schema } from 'effect'
import { Upload } from '@/schema-effect/upload.generated.ts'
import { Limits } from '@/schema-effect/limits.generated.ts'
import { Dotted } from '@/schema-effect/dotted.generated.ts'
import { Tree } from '@/schema-effect/tree.generated.ts'

export const readUpload = (value: typeof Upload.Type): string[] => [value.app_id, ...value.images]
export const readLimits = (value: typeof Limits.Type): [string, string | undefined] => [value.id, value.note]
export const readDotted = (value: typeof Dotted.Type): string => value['a.b']
export const readTree = (value: typeof Tree.Type): string => value.label

const accepts: Record<string, (value: unknown) => boolean> = {
  Upload: Schema.is(Upload),
  Limits: Schema.is(Limits),
  Dotted: Schema.is(Dotted),
  Tree: Schema.is(Tree),
}

for (const check of ${JSON.stringify(additionalPropertiesCases)}) {
  const accepted = accepts[check.model](check.value)
  if (accepted !== check.accept) {
    throw new Error(\`\${check.model}, \${check.name}: accepted is \${accepted}\`)
  }
}
`

Deno.test({
  name: 'typecheck - every model of a cycle compiles against Effect and loads first',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = runE2eFixture({
      peers,
      id: '@skmtc/gen-effect-schema',
      entry: effectSchemaEntry,
      document: cycleDocument,
    })

    // A failed run renders no files, and nothing then fails the check. Each
    // model has a schema, the barrel one more file, and the models of a
    // cycle a gen-typescript type each. The parser makes three enums, a map
    // and a member of a union models of their own: five more models, each
    // with a type.
    assertEquals(Object.keys(artifacts).length, 32)

    assertEquals(
      await checkGenerated({ artifacts, imports: { effect: EFFECT } }),
      [],
    )
  },
})

// The trap: `2FA` starts with a digit, and `export const 2FA = …` does not
// parse. `capitalize` keeps `Default` and `Delete` valid.
Deno.test({
  name: 'typecheck - schema names that are not valid bindings are repaired',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = runE2eFixture({
      peers,
      id: '@skmtc/gen-effect-schema',
      entry: effectSchemaEntry,
      document: awkwardNamesDocument,
    })

    assertEquals(Object.keys(artifacts).sort(), [
      'src/schema-effect/_2FA.generated.ts',
      'src/schema-effect/account.generated.ts',
      'src/schema-effect/default.generated.ts',
      'src/schema-effect/delete.generated.ts',
      'src/schema-effect/index.generated.ts',
    ])

    assertEquals(await checkGenerated({ artifacts, imports: { effect: EFFECT } }), [])
  },
})

// The trap: `Schema.Record(Schema.String, …)` beside a struct compiles and
// accepts `additionalProperties: true`, but checks a typed record against
// the named keys too, so Effect rejects `{id: 'x', count: 1}` (#101).
Deno.test({
  name: 'typecheck - a record beside properties checks only the other keys',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = runE2eFixture({
      peers,
      id: '@skmtc/gen-effect-schema',
      entry: effectSchemaEntry,
      document: additionalPropertiesDocument,
    })

    assertEquals(Object.keys(artifacts).sort(), [
      'src/schema-effect/dotted.generated.ts',
      'src/schema-effect/index.generated.ts',
      'src/schema-effect/limits.generated.ts',
      'src/schema-effect/tree.generated.ts',
      'src/schema-effect/upload.generated.ts',
      // A model that refers to itself takes its type annotation from gen-typescript.
      'src/types/tree.generated.ts',
    ])

    assertEquals(
      await checkGenerated({
        artifacts: { ...artifacts, 'src/consumer.ts': additionalPropertiesConsumer },
        imports: { effect: EFFECT },
      }),
      [],
    )
  },
})

// The trap: a pattern ending in `\` or written for another engine made the
// file fail to parse; a `*/` in the comment that replaces it would end the
// comment early. Every file has to compile and load.
Deno.test({
  name: 'typecheck - every pattern renders as a literal or a comment, and compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = runE2eFixture({
      peers,
      id: '@skmtc/gen-effect-schema',
      entry: effectSchemaEntry,
      document: patternDocument,
    })

    assertEquals(Object.keys(artifacts).sort(), [
      'src/schema-effect/account.generated.ts',
      'src/schema-effect/code.generated.ts',
      'src/schema-effect/dash.generated.ts',
      'src/schema-effect/escape.generated.ts',
      'src/schema-effect/index.generated.ts',
      'src/schema-effect/letters.generated.ts',
      'src/schema-effect/url.generated.ts',
    ])

    assertEquals(await checkGenerated({ artifacts, imports: { effect: EFFECT } }), [])
  },
})

/**
 * Models whose format Effect 4 has no check for (`src/formats.ts`). They stay
 * a plain string, so they accept every case, also one `stringFormatCases`
 * marks as refused.
 */
const uncheckedModels = ['DateTime', 'Date', 'Duration', 'Email', 'Uri', 'Ipv4', 'Ipv6']

/**
 * Cases that only a format check refuses, on a model with other checks:
 * WorkEmail's length and pattern pass `@example.com`, and only `email` refuses it.
 */
const uncheckedValues = [['WorkEmail', '@example.com']]

/** Loading it throws on the first case of `stringFormatCases` Effect gets wrong. */
const stringFormatConsumer = `import { Schema } from 'effect'
import { DateTime } from '@/schema-effect/dateTime.generated.ts'
import { Date } from '@/schema-effect/date.generated.ts'
import { Duration } from '@/schema-effect/duration.generated.ts'
import { Email } from '@/schema-effect/email.generated.ts'
import { Uri } from '@/schema-effect/uri.generated.ts'
import { Uuid } from '@/schema-effect/uuid.generated.ts'
import { Ipv4 } from '@/schema-effect/ipv4.generated.ts'
import { Ipv6 } from '@/schema-effect/ipv6.generated.ts'
import { UriTemplate } from '@/schema-effect/uriTemplate.generated.ts'
import { Slug } from '@/schema-effect/slug.generated.ts'
import { WorkEmail } from '@/schema-effect/workEmail.generated.ts'

const accepts: Record<string, (value: unknown) => boolean> = {
  DateTime: Schema.is(DateTime),
  Date: Schema.is(Date),
  Duration: Schema.is(Duration),
  Email: Schema.is(Email),
  Uri: Schema.is(Uri),
  Uuid: Schema.is(Uuid),
  Ipv4: Schema.is(Ipv4),
  Ipv6: Schema.is(Ipv6),
  UriTemplate: Schema.is(UriTemplate),
  Slug: Schema.is(Slug),
  WorkEmail: Schema.is(WorkEmail),
}

const unchecked: string[] = ${JSON.stringify(uncheckedModels)}
const uncheckedValues: string[][] = ${JSON.stringify(uncheckedValues)}

for (const check of ${JSON.stringify(stringFormatCases)}) {
  const accepted = accepts[check.model](check.value)
  const expected = unchecked.includes(check.model) || check.accept ||
    uncheckedValues.some(([model, value]) => model === check.model && value === check.value)
  if (accepted !== expected) {
    throw new Error(\`\${check.model}, \${JSON.stringify(check.value)}: accepted is \${accepted}\`)
  }
}
`

Deno.test({
  name: 'typecheck - each string format and pattern compiles against Effect and checks',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = runE2eFixture({
      peers,
      id: '@skmtc/gen-effect-schema',
      entry: effectSchemaEntry,
      document: stringFormatDocument,
    })

    // One file for each model, and the index.
    assertEquals(Object.keys(artifacts).length, 12)

    assertEquals(
      await checkGenerated({
        artifacts: { ...artifacts, 'src/consumer.ts': stringFormatConsumer },
        imports: { effect: EFFECT },
      }),
      [],
    )
  },
})

/** Loading it throws when an empty enum accepts a value of its type, or null. */
const emptyEnumConsumer = `import { Schema } from 'effect'
import { EmptyString } from '@/schema-effect/emptyString.generated.ts'
import { EmptyNumber } from '@/schema-effect/emptyNumber.generated.ts'
import { EmptyInteger } from '@/schema-effect/emptyInteger.generated.ts'
import { EmptyBoolean } from '@/schema-effect/emptyBoolean.generated.ts'

const cases: Array<[string, (value: unknown) => boolean, unknown]> = [
  ['EmptyString', Schema.is(EmptyString), 'x'],
  ['EmptyNumber', Schema.is(EmptyNumber), 1],
  ['EmptyInteger', Schema.is(EmptyInteger), 1],
  ['EmptyBoolean', Schema.is(EmptyBoolean), true],
]

for (const [name, accepts, sample] of cases) {
  for (const value of [sample, null]) {
    if (accepts(value)) {
      throw new Error(name + ' accepts ' + JSON.stringify(value))
    }
  }
}
`

// The trap: an empty `enum: []` rendered the plain type, which accepts any
// value of it.
Deno.test({
  name: 'typecheck - an empty enum compiles and accepts nothing',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = runE2eFixture({
      peers,
      id: '@skmtc/gen-effect-schema',
      entry: effectSchemaEntry,
      document: emptyEnumDocument,
    })

    assertEquals(
      await checkGenerated({
        artifacts: { ...artifacts, 'src/consumer.ts': emptyEnumConsumer },
        imports: { effect: EFFECT },
      }),
      [],
    )
  },
})

// The output in `cake-shop/` is this run's output (`cakeShop.test.ts`), so the
// files that the README shows compile.
Deno.test({
  name: 'typecheck - the output for Cake Shop Main compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = runE2eFixture({
      peers,
      id: '@skmtc/gen-effect-schema',
      entry: effectSchemaEntry,
      document: cakeShopMainDocument,
    })

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 32)

    assertEquals(await checkGenerated({ artifacts, imports: { effect: EFFECT } }), [])
  },
})
