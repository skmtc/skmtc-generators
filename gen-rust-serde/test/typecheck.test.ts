/**
 * The ground-truth gate: compile each generated module with `cargo check`.
 * A pinned string is just as happy to pin Rust that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `cargo` on the PATH.
 */
import { assertEquals } from '@std/assert'
import { checkRust } from '@skmtc/test-support'
import { edgeFixture, namesFixture } from './fixtures.ts'
import { generate } from './generate.ts'

Deno.test({
  name: 'typecheck - the models of the fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate()

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 13)

    assertEquals(await checkRust({ name: 'models', artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - the models of the edge fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(edgeFixture)

    assertEquals(Object.keys(artifacts).length, 10)

    assertEquals(await checkRust({ name: 'models', artifacts }), [])
  },
})

Deno.test({
  name: 'typecheck - each kind of declaration compiles and reads its JSON, in files with the suffix of generated files',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(namesFixture, '.generated')

    assertEquals(Object.keys(artifacts).length, 25)

    // `decode.rs` reads JSON into the models: a union with a discriminator,
    // and two properties of one Rust name.
    assertEquals(
      await checkRust({ name: 'models', artifacts, test: new URL('./decode.rs', import.meta.url) }),
      [],
    )
  },
})
