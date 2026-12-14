/**
 * The ground-truth gate: compile the generated package with the
 * hand-written client, and call the pet store SDK and the wire SDK against
 * a backend that sends nothing. A pinned string is just as happy to pin
 * Scala that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `scala-cli` on the PATH.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkScala, STTP_CLIENT } from '@skmtc/test-support'
import { edge } from '@skmtc/test-support/documents/edge.scala-sttp'
import { generate } from './generate.ts'
import { petstore } from '@skmtc/test-support/documents/petstore'
import { wire } from '@skmtc/test-support/documents/wire.scala-sttp'

const project = {
  name: 'api',
  baseFiles: [new URL('../base-files/', import.meta.url)],
  dependencies: [STTP_CLIENT],
}

Deno.test({
  name: 'typecheck - the pet store SDK compiles, and answers as the document says',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(petstore)

    // Also fails when a file that `SdkCheck.scala` does not need is missing.
    assertEquals(Object.keys(artifacts).length, 8)

    assertEquals(
      await checkScala({
        ...project,
        artifacts,
        main: new URL('./SdkCheck.scala', import.meta.url),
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
      'api/GetApiEventsAtIdsRefCreatedParam.generated.scala',
      'api/GetApiEventsAtIdsRefRefParam.generated.scala',
      'api/Kind.generated.scala',
      'api/ReportsService.generated.scala',
      'api/Services.generated.scala',
      'api/Thing.generated.scala',
      'api/ThingsService.generated.scala',
    ])

    assertEquals(
      await checkScala({
        ...project,
        artifacts,
        main: new URL('./WireCheck.scala', import.meta.url),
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

    // A failed run renders no files, and nothing then fails the check. The
    // parser makes the multipart body a component, so it is a model, though
    // the operation gets no method.
    assertEquals(Object.keys(artifacts).toSorted(), [
      'api/CreateApiFilesBody.generated.scala',
      'api/FilesService.generated.scala',
      'api/ReportsService.generated.scala',
      'api/Services.generated.scala',
    ])

    assertEquals(await checkScala({ ...project, artifacts }), [])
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
    assertEquals(Object.keys(artifacts).length, 34)

    assertEquals(await checkScala({ ...project, artifacts }), [])
  },
})
