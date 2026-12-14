/**
 * The ground-truth gate for objects with `properties` and
 * `additionalProperties` together (#101): emit them, then type-check a
 * consumer that reads and builds them. A pinned string is just as happy to
 * pin a type that compiles but reads every property as `unknown`.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write/run/net, which
 * the default test task does not grant.
 */
import { assertEquals } from '@std/assert'
import {
  additionalPropertiesDocument,
  awkwardNamesDocument,
  cakeShopMainDocument,
  checkGenerated,
  closedValue,
  emptyEnumDocument,
  intersectionCycleDocument,
  intersectionDocument,
  keepAllRefs,
  nodeValue,
  paymentValue,
  runE2eFixture
} from '@skmtc/test-support'
import { typescriptEntry } from '../src/mod.ts'

// The trap: `{app_id: string, …} | {[key: string]: unknown}` compiles on its
// own. Only a consumer that reads `Upload['app_id']` sees `unknown`, and an
// assignment such as `const id: string = upload.app_id` also compiles when
// the type is `never` or `any`, so `Equals` compares the types both ways.
const consumer = `import type {Upload} from '@/types/upload.generated.ts'
import type {Limits} from '@/types/limits.generated.ts'
import type {Dotted} from '@/types/dotted.generated.ts'
import type {Tree} from '@/types/tree.generated.ts'

type Equals<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false

export const uploadAppId: Equals<Upload['app_id'], string> = true
export const uploadImages: Equals<Upload['images'], Array<string>> = true
export const limitsId: Equals<Limits['id'], string> = true
export const limitsNote: Equals<Limits['note'], string | undefined> = true
export const dottedKey: Equals<Dotted['a.b'], string> = true
export const treeLabel: Equals<Tree['label'], string> = true

export const upload: Upload = {app_id: 'app', images: [], extra: {any: 'value'}}
export const limits: Limits = {id: 'api', note: 'n', perMinute: 60}
export const dotted: Dotted = {'a.b': 'x', aXb: 1}
export const tree: Tree = {label: 'root', left: {label: 'leaf'}}

// @ts-expect-error The required keys are missing; the old union took this through its record member.
export const missing: Upload = {other: 1}
`

Deno.test({
  name: 'typecheck - a consumer reads and builds every object with properties and a record as its own type',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = runE2eFixture({
      id: '@skmtc/gen-typescript',
      entry: typescriptEntry,
      document: additionalPropertiesDocument
    })

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).sort(), [
      'src/types/dotted.generated.ts',
      'src/types/limits.generated.ts',
      'src/types/tree.generated.ts',
      'src/types/upload.generated.ts'
    ])

    assertEquals(
      await checkGenerated({ artifacts: { ...artifacts, 'src/consumer.ts': consumer }, imports: {} }),
      []
    )
  }
})

// The trap: `2FA` starts with a digit, and `export type 2FA = …` does not
// parse. `capitalize` keeps `Default` and `Delete` valid, so their file
// paths do not change.
Deno.test({
  name: 'typecheck - schema names that are not valid bindings are repaired',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = runE2eFixture({ id: '@skmtc/gen-typescript', entry: typescriptEntry, document: awkwardNamesDocument })

    assertEquals(Object.keys(artifacts).sort(), [
      'src/types/_2FA.generated.ts',
      'src/types/account.generated.ts',
      'src/types/default.generated.ts',
      'src/types/delete.generated.ts'
    ])

    assertEquals(await checkGenerated({ artifacts, imports: {} }), [])
  }
})

// `number` is not compared: gen-typescript types a number enum as `number`
// whatever it lists.
const emptyEnumConsumer = `import type {EmptyString} from '@/types/emptyString.generated.ts'
import type {EmptyInteger} from '@/types/emptyInteger.generated.ts'
import type {EmptyBoolean} from '@/types/emptyBoolean.generated.ts'

type Equals<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false

export const emptyString: Equals<EmptyString, never> = true
export const emptyInteger: Equals<EmptyInteger, never> = true
export const emptyBoolean: Equals<EmptyBoolean, never> = true
`

// The trap: an integer `enum: []` gave `export type EmptyInteger = ;`,
// which does not parse, and a boolean one gave `boolean`.
Deno.test({
  name: 'typecheck - an empty enum compiles as never',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = runE2eFixture({ id: '@skmtc/gen-typescript', entry: typescriptEntry, document: emptyEnumDocument })

    assertEquals(await checkGenerated({ artifacts: { ...artifacts, 'src/consumer.ts': emptyEnumConsumer }, imports: {} }), [])
  }
})

const intersectionConsumer = `import type {Pet} from '@/types/pet.generated.ts'
import type {Payment} from '@/types/payment.generated.ts'

export const pet: Pet = {kind: 'dog', name: 'Rex'}
export const payment: Payment = ${JSON.stringify(paymentValue)}

// @ts-expect-error \`kind\` is required by Animal, the other member.
export const missing: Pet = {name: 'Rex'}
`

Deno.test({
  name: 'typecheck - an intersection takes the keys of every member',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = runE2eFixture({
      id: '@skmtc/gen-typescript',
      entry: typescriptEntry,
      document: intersectionDocument,
      system: keepAllRefs
    })

    assertEquals(Object.keys(artifacts).length, 6)

    assertEquals(
      await checkGenerated({ artifacts: { ...artifacts, 'src/consumer.ts': intersectionConsumer }, imports: {} }),
      []
    )
  }
})

const intersectionCycleConsumer = `import type {Node} from '@/types/node.generated.ts'
import type {Closed} from '@/types/closed.generated.ts'

export const node: Node = ${JSON.stringify(nodeValue)}
export const closed: Closed = ${JSON.stringify(closedValue)}
`

// The trap: a type alias that names itself as a member of its own
// intersection, with no property between, does not compile (TS2456). These
// refs lead back through a property.
Deno.test({
  name: 'typecheck - an intersection with a ref that closes a cycle compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = runE2eFixture({
      id: '@skmtc/gen-typescript',
      entry: typescriptEntry,
      document: intersectionCycleDocument
    })

    // The parser makes the `items` of `Node.children` a component of its own.
    assertEquals(Object.keys(artifacts).length, 4)

    assertEquals(
      await checkGenerated({ artifacts: { ...artifacts, 'src/consumer.ts': intersectionCycleConsumer }, imports: {} }),
      []
    )
  }
})

// The output in `cake-shop/` is this run's output (`cakeShop.test.ts`), so the
// files that the README shows compile.
Deno.test({
  name: 'typecheck - the output for Cake Shop Main compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = runE2eFixture({
      id: '@skmtc/gen-typescript',
      entry: typescriptEntry,
      document: cakeShopMainDocument
    })

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 30)

    assertEquals(await checkGenerated({ artifacts, imports: {} }), [])
  }
})
