/**
 * The ground-truth gate: compile the generated module with the
 * hand-written client, each warning as an error, and call the pet store
 * SDK and the wire SDK against a fake server. A pinned string is just as
 * happy to pin Rust that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `cargo` on the PATH.
 */
import { assertEquals } from '@std/assert'
import { checkRust } from '@skmtc/test-support'
import { edge } from './edge.ts'
import { generate } from './generate.ts'
import { petstore } from './petstore.ts'
import { wire } from './wire.ts'

const baseFiles = [new URL('../base-files/', import.meta.url)]

/** What the SDK needs beside serde, and what its tests need to await a call. */
const dependencies = [
  'reqwest = { version = "0.12", default-features = false }',
  'tokio = { version = "1", features = ["macros", "rt"] }',
]

Deno.test({
  name:
    'typecheck - the pet store SDK compiles, and answers as the document says',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(petstore)

    // Also fails when a file that `sdk.rs` does not need is missing.
    assertEquals(Object.keys(artifacts).length, 6)

    assertEquals(
      await checkRust({
        name: 'api',
        artifacts,
        baseFiles,
        dependencies,
        test: new URL('./sdk.rs', import.meta.url),
      }),
      [],
    )
  },
})

Deno.test({
  name:
    'typecheck - the wire SDK compiles, and sends each value in its wire form',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(wire)

    assertEquals(Object.keys(artifacts).toSorted(), [
      'api/default_api.rs',
      'api/mod.rs',
      'api/part_type.rs',
      'api/thing.rs',
      'api/things_api.rs',
    ])

    assertEquals(
      await checkRust({
        name: 'api',
        artifacts,
        baseFiles,
        dependencies,
        test: new URL('./wire.rs', import.meta.url),
      }),
      [],
    )
  },
})

Deno.test({
  name:
    'typecheck - the edge SDK compiles, in files with the suffix of generated files',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(edge, '.generated')

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).toSorted(), [
      'api/files_api.generated.rs',
      'api/mod.rs',
      'api/request_api.generated.rs',
    ])

    assertEquals(
      await checkRust({ name: 'api', artifacts, baseFiles, dependencies }),
      [],
    )
  },
})
