/**
 * The ground-truth gate: load each generated file with `php`, which
 * compiles it. A pinned string is just as happy to pin PHP that the
 * compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `php` on the PATH.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkPhp, toModelPatternDocument } from '@skmtc/test-support'
import { formsFixture, namesFixture } from '@skmtc/test-support/documents/fixtures.php-dto'
import { generate } from './generate.ts'

Deno.test({
  name:
    'typecheck - the models of the fixture compile, and read and write their JSON',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate()

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 10)

    assertEquals(
      await checkPhp({
        artifacts,
        test: new URL('./roundtrip.php', import.meta.url),
      }),
      [],
    )
  },
})

Deno.test({
  name:
    'typecheck - enums, unions, maps and the other keys of a class compile, and read and write their JSON',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(formsFixture)

    assertEquals(Object.keys(artifacts).length, 11)

    assertEquals(
      await checkPhp({
        artifacts,
        test: new URL('./forms.php', import.meta.url),
      }),
      [],
    )
  },
})

Deno.test({
  name: 'typecheck - each name that PHP cannot write as it is compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(namesFixture)

    assertEquals(Object.keys(artifacts).length, 8)

    assertEquals(await checkPhp({ artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - the default settings give files that compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(namesFixture, {})

    assertEquals(Object.keys(artifacts).length, 8)

    assertEquals(await checkPhp({ artifacts }), [])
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
    assertEquals(Object.keys(artifacts).length, 26)

    assertEquals(await checkPhp({ artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - two models that give one name compile, each in the file of its name',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(toModelPatternDocument('model-names-clash-after-change-of-case'))

    assertEquals(Object.keys(artifacts).length, 4)

    assertEquals(await checkPhp({ artifacts }), [])
  },
})
