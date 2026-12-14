/**
 * The runtime gate: compile the pet store SDK with the hand-written
 * client and the program `wire.swift`, and run it. `swiftc -typecheck`
 * accepts a client that sends a wrong request. The program checks the
 * URL, the headers and the body of each request, against the table "The
 * text of a value in a request" of the README.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run,
 * which the default test task does not grant, and `swiftc` on the PATH.
 */
import { assertEquals } from '@std/assert'
import { runSwift } from '@skmtc/test-support'
import { generate } from './generate.ts'
import { petstore } from '@skmtc/test-support/documents/petstore'

Deno.test({
  name: 'wire - the client writes each value of a request as the README says',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(petstore)

    assertEquals(
      await runSwift({
        artifacts,
        baseFiles: [
          new URL('../base-files/', import.meta.url),
          new URL('../../gen-swift-codable/base-files/', import.meta.url),
        ],
        main: new URL('./wire.swift', import.meta.url),
      }),
      [],
    )
  },
})
