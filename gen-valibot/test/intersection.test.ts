/**
 * An `allOf` that keeps a `$ref` reaches the router as an intersection. It
 * renders `v.intersect` of its members.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { intersectionCycleDocument, intersectionDocument, keepAllRefs, runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { valibotEntry } from '../src/mod.ts'

Deno.test('a ref and an object render as an intersection of the two', () => {
  const { artifacts } = runE2eFixture({
    peers,
    id: '@skmtc/gen-valibot',
    entry: valibotEntry,
    document: intersectionDocument,
    system: keepAllRefs
  })

  assertEquals(
    artifacts['src/types/pet.generated.ts'],
    `import * as v from 'valibot'\nimport {animal} from '@/types/animal.generated.ts'\n\nexport const pet = v.intersect([animal, v.object({name: v.optional(v.string())})]);\n`
  )
})

// The trap: `v.variant` types its options as objects, and fails at parse for
// an intersection. An intersection has no `variantKeys`, so `v.union` renders.
Deno.test('a discriminated union of intersections renders as a plain union', () => {
  const { artifacts } = runE2eFixture({
    peers,
    id: '@skmtc/gen-valibot',
    entry: valibotEntry,
    document: intersectionDocument,
    system: keepAllRefs
  })

  assertStringIncludes(artifacts['src/types/payment.generated.ts'], 'export const payment = v.union([card, bank]);')
})

Deno.test('a ref that closes a cycle is lazy inside the intersection', () => {
  const { artifacts } = runE2eFixture({
    peers,
    id: '@skmtc/gen-valibot',
    entry: valibotEntry,
    document: intersectionCycleDocument
  })

  // The parser makes the `items` of `Node.children` a model of its own.
  assertStringIncludes(
    artifacts['src/types/node.generated.ts'],
    'export const node: v.GenericSchema<Node> = v.object({name: v.string(), children: v.array(v.lazy(() => nodePropertiesChildrenItems))});'
  )
  assertStringIncludes(
    artifacts['src/types/nodePropertiesChildrenItems.generated.ts'],
    'export const nodePropertiesChildrenItems = v.intersect([v.lazy(() => node), v.object({extra: v.optional(v.string())})]);'
  )
  assertStringIncludes(
    artifacts['src/types/closed.generated.ts'],
    'v.intersect([v.lazy(() => base), v.object({b: v.optional(v.string())})]);'
  )
})
