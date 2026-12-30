/**
 * An `allOf` that keeps a `$ref` reaches the router as an intersection. It
 * renders each member, joined with `&`.
 */
import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assertEquals, assertStringIncludes } from '@std/assert'
import { OasIntersection } from '@skmtc/core/OasIntersection'
import { OasObject } from '@skmtc/core/OasObject'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { TsIntersection } from '../src/TsIntersection.ts'
import {
  intersectionCycleDocument,
  intersectionDocument,
  keepAllRefs,
  objectOneOfCycleDocument,
  runE2eFixture
} from '@skmtc/test-support'
import { typescriptEntry } from '../src/mod.ts'
import { toTsValue } from '../src/Ts.ts'
import { toGenerateContext } from './helpers/toGenerateContext.ts'
import { fillers } from '@skmtc/core/testing'

const renderIntersection = (members: OasIntersection['members']): string =>
  `${toTsValue({
    schema: new OasIntersection({ ...fillers.OasIntersection, members }),
    destinationPath: normalizeWorkspacePath('/test'),
    required: true,
    context: toGenerateContext()
  })}`

// skmtc-generators#151: core keeps a `oneOf` member that closes a cycle as
// the parent's empty object and the ref. The empty object rendered as
// `Record<string, never>` and turned each property of the ref into `never`.
Deno.test('an empty object beside a oneOf member that closes a cycle is left out', () => {
  const { artifacts } = runE2eFixture({
    id: '@skmtc/gen-typescript',
    entry: typescriptEntry,
    document: objectOneOfCycleDocument
  })

  // The parser keeps a member that `type: object` does not change as its
  // `$ref`, and makes the member that closes the cycle a component.
  assertStringIncludes(
    artifacts['src/types/field.generated.ts'],
    `export type Field = StringField | FieldOneOfMerged1;`
  )
  assertStringIncludes(
    artifacts['src/types/fieldOneOfMerged1.generated.ts'],
    `export type FieldOneOfMerged1 = ArrayField;`
  )
})

Deno.test('an empty object with additionalProperties: false beside a oneOf member that closes a cycle is left out too', () => {
  const { artifacts } = runE2eFixture({
    id: '@skmtc/gen-typescript',
    entry: typescriptEntry,
    document: objectOneOfCycleDocument
  })

  assertStringIncludes(
    artifacts['src/types/closedFieldOneOfMerged1.generated.ts'],
    `export type ClosedFieldOneOfMerged1 = ClosedArrayField;`
  )
})

// A caller outside the router may build the class without `members`: it
// renders every member of the schema, as before #151.
Deno.test('TsIntersection without members renders each member of the schema', () => {
  const intersection = new TsIntersection({
    context: toGenerateContext(),
    destinationPath: normalizeWorkspacePath('/test'),
    modifiers: { required: true, nullable: false },
    generatorKey: toGeneratorOnlyKey({ generatorId: '@skmtc/gen-typescript' }),
    schema: new OasIntersection({ ...fillers.OasIntersection, members: [new OasObject({ ...fillers.OasObject, properties: {} })] })
  })

  assertEquals(`${intersection}`, 'Record<string, never>')
})

Deno.test('an intersection with no member left renders unknown', () => {
  assertEquals(renderIntersection([]), 'unknown')
  assertEquals(renderIntersection([new OasObject({ ...fillers.OasObject, properties: {} })]), 'unknown')
})

Deno.test('a ref and an object render as an intersection of the two', () => {
  const { artifacts } = runE2eFixture({
    id: '@skmtc/gen-typescript',
    entry: typescriptEntry,
    document: intersectionDocument,
    system: keepAllRefs
  })

  assertEquals(
    artifacts['src/types/pet.generated.ts'],
    `import type {Animal} from '@/types/animal.generated.ts'\n\nexport type Pet = (Animal) & ({name?: string | undefined});\n`
  )
})

Deno.test('a ref that closes a cycle renders by name inside the intersection', () => {
  const { artifacts } = runE2eFixture({
    id: '@skmtc/gen-typescript',
    entry: typescriptEntry,
    document: intersectionCycleDocument
  })

  // The parser makes the `items` of `children` a component.
  assertStringIncludes(
    artifacts['src/types/node.generated.ts'],
    'export type Node = {name: string, children: Array<NodePropertiesChildrenItems>};'
  )
  assertStringIncludes(
    artifacts['src/types/nodePropertiesChildrenItems.generated.ts'],
    'export type NodePropertiesChildrenItems = (Node) & ({extra?: string | undefined});'
  )
  assertStringIncludes(
    artifacts['src/types/closed.generated.ts'],
    'export type Closed = (Base) & ({b?: string | undefined});'
  )
})
