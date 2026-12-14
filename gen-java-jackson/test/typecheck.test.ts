/**
 * The ground-truth gate: compile each generated package with `javac`. A
 * pinned string is just as happy to pin Java that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, `javac` and `java` on the PATH, and
 * the Jackson jars in `JAVA_CLASSPATH`.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkJava } from '@skmtc/test-support'
import {
  clashFixture,
  edgeFixture,
  namesFixture,
  textFixture,
  unionFixture,
} from '@skmtc/test-support/documents/fixtures.java-jackson'
import { generate } from './generate.ts'

Deno.test({
  name: 'typecheck - the models of the fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate()

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 13)

    assertEquals(await checkJava({ artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - the models of the edge fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(edgeFixture)

    assertEquals(Object.keys(artifacts).length, 8)

    assertEquals(await checkJava({ artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - each kind of declaration compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(namesFixture)

    assertEquals(Object.keys(artifacts).length, 15)

    assertEquals(await checkJava({ artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - text of the document that Java reads as code compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(textFixture)

    assertEquals(Object.keys(artifacts).length, 2)

    assertEquals(await checkJava({ artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - inline schemas beside a model of the same name compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(clashFixture)

    assertEquals(Object.keys(artifacts).length, 5)

    assertEquals(await checkJava({ artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - sealed interfaces and their members compile, and Jackson reads and writes a member of two',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(unionFixture)

    assertEquals(Object.keys(artifacts).length, 16)

    assertEquals(
      await checkJava({
        artifacts,
        name: 'orders',
        test: new URL('./java/UnionTest.java', import.meta.url),
      }),
      [],
    )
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

    assertEquals(await checkJava({ artifacts }), [])
  },
})
