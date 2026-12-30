/**
 * The ground-truth gate: compile each generated project with
 * `dotnet build`. A pinned string is just as happy to pin C# that the
 * compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `dotnet` on the PATH.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkCsharp, toModelPatternDocument } from '@skmtc/test-support'
import { edgeFixture, kindsFixture } from '@skmtc/test-support/documents/fixtures.csharp-stj'
import { generate } from './generate.ts'

Deno.test({
  name: 'typecheck - the models of the fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate()

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 10)

    assertEquals(await checkCsharp({ artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - the models of the edge fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(edgeFixture)

    assertEquals(Object.keys(artifacts).length, 7)

    assertEquals(await checkCsharp({ artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - each use of a component with no declaration compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(kindsFixture)

    assertEquals(Object.keys(artifacts).length, 5)

    assertEquals(await checkCsharp({ artifacts }), [])
  },
})

// The output in `cake-shop/` is this run's output (`cakeShop.test.ts`), so the
// code that the README shows passes the same check.
Deno.test({
  name: 'typecheck - the output for Cake Shop Main compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(cakeShopMainDocument)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 25)

    assertEquals(await checkCsharp({ artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - two models that give one name compile, each in the file of its name',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(toModelPatternDocument('model-names-clash-after-change-of-case'))

    assertEquals(Object.keys(artifacts).length, 4)

    assertEquals(await checkCsharp({ artifacts }), [])
  },
})
