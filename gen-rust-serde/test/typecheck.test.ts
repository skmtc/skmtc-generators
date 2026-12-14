/**
 * The ground-truth gate: compile each generated module with `cargo check`.
 * A pinned string is just as happy to pin Rust that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `cargo` on the PATH.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkRust } from '@skmtc/test-support'
import { edgeFixture, namesFixture } from '@skmtc/test-support/documents/fixtures.rust-serde'
import { generate } from './generate.ts'

Deno.test({
  name: 'typecheck - the models of the fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate()

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 16)

    assertEquals(await checkRust({ name: 'models', artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - the models of the edge fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(edgeFixture)

    assertEquals(Object.keys(artifacts).length, 15)

    assertEquals(await checkRust({ name: 'models', artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - each kind of declaration compiles and reads its JSON, in files with the suffix of generated files',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(namesFixture, '.generated')

    assertEquals(Object.keys(artifacts).length, 35)

    // `decode.rs` reads JSON into the models: a union with a discriminator,
    // and two properties of one Rust name.
    assertEquals(
      await checkRust({ name: 'models', artifacts, test: new URL('./decode.rs', import.meta.url) }),
      [],
    )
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
    assertEquals(Object.keys(artifacts).length, 32)

    assertEquals(await checkRust({ name: 'models', artifacts }), [])
  },
})
