/**
 * The runtime gate: compile the generated models of the fixture with the
 * files of `base-files/` and the program `wire.swift`, and run it.
 * `swiftc -typecheck` accepts a type that reads or writes the wrong
 * JSON. The program reads JSON into the models and writes it again.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run,
 * which the default test task does not grant, and `swiftc` on the PATH.
 */
import { assertEquals } from '@std/assert'
import { runSwift } from '@skmtc/test-support'
import { generate } from './generate.ts'

Deno.test({
  name:
    'wire - the models and the base files read and write JSON as the API does',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate()

    assertEquals(
      await runSwift({
        artifacts,
        baseFiles: [new URL('../base-files/', import.meta.url)],
        main: new URL('./wire.swift', import.meta.url),
      }),
      [],
    )
  },
})
