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
import { cakeShopMainDocument, checkRust } from '@skmtc/test-support'
import { edge, names } from '@skmtc/test-support/documents/edge.rust-reqwest'
import { generate } from './generate.ts'
import { petstore } from '@skmtc/test-support/documents/petstore.rust-reqwest'
import { wire } from '@skmtc/test-support/documents/wire.rust-reqwest'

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
    assertEquals(Object.keys(artifacts).length, 8)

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
      'api/mod.rs',
      'api/operations.rs',
      'api/types/mod.rs',
      'api/types/part_type.rs',
      'api/types/patch_api_things_thing_name_parts_type_sort_param.rs',
      'api/types/thing.rs',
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
      'api/mod.rs',
      'api/operations.generated.rs',
      'api/types/create_api_files_body.generated.rs',
      'api/types/mod.rs',
    ])

    assertEquals(
      await checkRust({ name: 'api', artifacts, baseFiles, dependencies }),
      [],
    )
  },
})

Deno.test({
  name:
    'typecheck - models named as the client, its error and a Result compile beside them',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(names)

    assertEquals(Object.keys(artifacts).length, 6)

    assertEquals(
      await checkRust({ name: 'api', artifacts, baseFiles, dependencies }),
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
    assertEquals(Object.keys(artifacts).length, 33)

    assertEquals(await checkRust({ name: 'api', artifacts, baseFiles, dependencies }), [])
  },
})

Deno.test({
  name: 'typecheck - two operations that give one method name compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const toPath = (...names: string[]) => ({
      get: {
        tags: ['things'],
        parameters: names.map((name) => ({
          name,
          in: 'path',
          required: true,
          schema: { type: 'string' },
        })),
        responses: { '204': { description: 'done' } },
      },
    })

    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'One name', version: '1.0.0' },
      paths: {
        '/orders': toPath(),
        '/orders.': toPath(),
        '/a.changeStage': toPath(),
        '/a.change_stage': toPath(),
      },
    })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'api/mod.rs',
      'api/operations.rs',
    ])

    assertEquals(await checkRust({ name: 'api', artifacts, baseFiles, dependencies }), [])
  },
})
