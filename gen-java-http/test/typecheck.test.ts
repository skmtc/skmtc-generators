/**
 * The ground-truth gate: compile the generated package with the
 * hand-written client, with `javac` and each lint warning as an error,
 * and call the pet store SDK and the wire SDK against a fake server. A
 * pinned string is just as happy to pin Java that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, `javac` and `java` on the PATH,
 * and the Jackson jars in `JAVA_CLASSPATH`: `jackson-annotations`,
 * `jackson-databind`, `jackson-core` and `jackson-datatype-jsr310`.
 */
import { assertEquals } from '@std/assert'
import { checkJava } from '@skmtc/test-support'
import { edge } from './edge.ts'
import { generate } from './generate.ts'
import { petstore } from './petstore.ts'
import { wire } from './wire.ts'

const baseFiles = [
  new URL('../base-files/', import.meta.url),
  new URL('./java/support/', import.meta.url),
]

Deno.test({
  name: 'typecheck - the pet store SDK compiles, and answers as the document says',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(petstore)

    assertEquals(
      await checkJava({
        name: 'api',
        artifacts,
        baseFiles,
        test: new URL('./java/SdkTest.java', import.meta.url),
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
      'api/Api.java',
      'api/GetApiEventsAtIdsRefOptions.java',
      'api/GetApiNumNOptions.java',
      'api/ResponsePage.java',
      'api/ServicesService.java',
      'api/Thing.java',
      'api/ThingsService.java',
    ])

    assertEquals(
      await checkJava({
        name: 'api',
        artifacts,
        baseFiles,
        test: new URL('./java/WireTest.java', import.meta.url),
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
      'api/Api.java',
      'api/FilesService.java',
      'api/GetApiUsersIdOptions.java',
      'api/RequestService.java',
    ])

    assertEquals(await checkJava({ name: 'api', artifacts, baseFiles }), [])
  },
})
