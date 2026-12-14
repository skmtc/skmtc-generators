/**
 * The ground-truth gate: compile each generated package with the Scala
 * compiler, and send JSON through the codecs. A pinned string is just as
 * happy to pin Scala that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `scala-cli` on the PATH.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkScala } from '@skmtc/test-support'
import { edgeFixture, inlineFixture, namesFixture } from '@skmtc/test-support/documents/fixtures.scala-circe'
import { generate } from './generate.ts'

Deno.test({
  name: 'typecheck - the models of the fixture compile, and their codecs read and write JSON',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate()

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 15)

    assertEquals(
      await checkScala({ artifacts, main: new URL('./Main.scala', import.meta.url) }),
      [],
    )
  },
})

Deno.test({
  name: 'typecheck - the models of the edge fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(edgeFixture)

    assertEquals(Object.keys(artifacts).length, 8)

    assertEquals(await checkScala({ artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - each kind of declaration compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(namesFixture)

    assertEquals(Object.keys(artifacts).length, 14)

    assertEquals(await checkScala({ artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - inline objects and enums compile as models of their own',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(inlineFixture)

    assertEquals(Object.keys(artifacts).length, 9)

    assertEquals(await checkScala({ artifacts }), [])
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
    assertEquals(Object.keys(artifacts).length, 30)

    assertEquals(await checkScala({ artifacts }), [])
  },
})
