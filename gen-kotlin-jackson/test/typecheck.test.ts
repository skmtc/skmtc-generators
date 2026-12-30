/**
 * The ground-truth gate: compile the generated models with `kotlinc`, with
 * each warning as an error. A pinned string is just as happy to pin Kotlin
 * that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, `kotlinc` on the PATH, and the
 * Jackson jars in `KOTLIN_CLASSPATH`: `jackson-annotations`,
 * `jackson-databind` and `jackson-core`.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkKotlin } from '@skmtc/test-support'
import { generate } from './generate.ts'

Deno.test({
  name: 'typecheck - the models of the fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate()

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 18)

    assertEquals(await checkKotlin({ artifacts }), [])
  }
})

Deno.test({
  name: 'typecheck - the models of Cake Shop Main compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(cakeShopMainDocument)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 30)

    assertEquals(await checkKotlin({ artifacts }), [])
  }
})
