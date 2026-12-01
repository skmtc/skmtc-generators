/**
 * The ground-truth gate: compile the generated package with the
 * hand-written client, run `go vet` on it, and call the pet store SDK and
 * the wire SDK against a fake server. A pinned string is just as happy to
 * pin Go that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `go` on the PATH.
 */
import { assertEquals } from '@std/assert'
import { checkGo } from '@skmtc/test-support'
import { edge } from './edge.ts'
import { generate } from './generate.ts'
import { petstore } from './petstore.ts'
import { wire } from './wire.ts'

const baseFiles = [new URL('../base-files/', import.meta.url)]

Deno.test({
  name: 'typecheck - the pet store SDK compiles, and answers as the document says',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(petstore)

    // Also fails when a file that `sdk_test.go` does not need is missing.
    assertEquals(Object.keys(artifacts).length, 7)

    assertEquals(
      await checkGo({
        name: 'api',
        artifacts,
        baseFiles,
        test: new URL('./sdk_test.go', import.meta.url),
      }),
      [],
    )
  },
})

Deno.test({
  name: 'typecheck - the wire SDK compiles, and sends each value in its wire form',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(wire)

    assertEquals(Object.keys(artifacts).toSorted(), [
      'api/response_page.generated.go',
      'api/services.go',
      'api/services_service.generated.go',
      'api/thing.generated.go',
      'api/things_service.generated.go',
    ])

    assertEquals(
      await checkGo({
        name: 'api',
        artifacts,
        baseFiles,
        test: new URL('./wire_test.go', import.meta.url),
      }),
      [],
    )
  },
})

Deno.test({
  name: 'typecheck - the edge SDK compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(edge)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).toSorted(), [
      'api/files_service.generated.go',
      'api/request_service.generated.go',
      'api/services.go',
    ])

    assertEquals(await checkGo({ name: 'api', artifacts, baseFiles }), [])
  },
})
