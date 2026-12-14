/**
 * The ground-truth gate: compile each generated package with `go vet`. A
 * pinned string is just as happy to pin Go that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `go` on the PATH.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkGo } from '@skmtc/test-support'
import { edgeFixture, namesFixture } from '@skmtc/test-support/documents/fixtures.go-json'
import { generate } from './generate.ts'

Deno.test({
  name: 'typecheck - the models of the fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate()

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 12)

    assertEquals(await checkGo({ name: 'orders', artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - the models of the edge fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(edgeFixture)

    assertEquals(Object.keys(artifacts).length, 8)

    assertEquals(await checkGo({ name: 'orders', artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - each kind of declaration compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(namesFixture)

    assertEquals(Object.keys(artifacts).length, 12)

    assertEquals(await checkGo({ name: 'orders', artifacts }), [])
  },
})

// The output in `cake-shop/` is this run's output (`cakeShop.test.ts`), so the
// code that the README shows compiles.
Deno.test({
  name: 'typecheck - the output for Cake Shop Main compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(cakeShopMainDocument)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 30)

    assertEquals(await checkGo({ name: 'orders', artifacts }), [])
  },
})
