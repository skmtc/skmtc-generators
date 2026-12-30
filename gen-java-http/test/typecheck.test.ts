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
import { cakeShopMainDocument, checkJava } from '@skmtc/test-support'
import { edge } from '@skmtc/test-support/documents/edge'
import { generate } from './generate.ts'
import { petstore } from '@skmtc/test-support/documents/petstore.java-http'
import { wire } from '@skmtc/test-support/documents/wire.java-http'

const baseFiles = [
  new URL('../base-files/', import.meta.url),
  new URL('./java/support/', import.meta.url),
]

Deno.test({
  name:
    'typecheck - the pet store SDK compiles, and answers as the document says',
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
  name:
    'typecheck - the wire SDK compiles, and sends each value in its wire form',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(wire)

    assertEquals(Object.keys(artifacts).toSorted(), [
      'api/Api.java',
      'api/Box.java',
      'api/Circle.java',
      'api/DeleteApiObjectsFiltersParamItems.java',
      'api/GetApiConvertRequestResponse.java',
      'api/GetApiEventsAtIdsRefCreatedParam.java',
      'api/GetApiEventsAtIdsRefRefParam.java',
      'api/GetApiObjectsXObjParam.java',
      'api/GetApiSearchFilterParam.java',
      'api/PageResponse.java',
      'api/ServicesService.java',
      'api/Shape.java',
      'api/Square.java',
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
      'api/CreateApiFilesBody.java',
      'api/FilesService.java',
      'api/RequestService.java',
    ])

    assertEquals(await checkJava({ name: 'api', artifacts, baseFiles }), [])
  },
})

// The output in `cake-shop/` is this run's output (`cakeShop.test.ts`), so the
// code that the README shows compiles.
Deno.test({
  name: 'typecheck - the output for Cake Shop Main compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(cakeShopMainDocument)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 34)

    assertEquals(await checkJava({ name: 'api', artifacts, baseFiles }), [])
  },
})

Deno.test({
  name: 'typecheck - an SDK with a model named as a service and one named Api compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'Names', version: '1.0.0' },
      paths: {
        '/pets': {
          get: {
            tags: ['pets'],
            responses: {
              '200': {
                description: 'ok',
                content: {
                  'application/json': { schema: { $ref: '#/components/schemas/PetsService' } },
                },
              },
            },
          },
        },
      },
      components: {
        schemas: {
          PetsService: { type: 'object', properties: { name: { type: 'string' } } },
          Api: { type: 'object', properties: { name: { type: 'string' } } },
        },
      },
    })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'api/Api.java',
      'api/Api2.java',
      'api/PetsService.java',
      'api/PetsService2.java',
    ])

    assertEquals(await checkJava({ name: 'api', artifacts, baseFiles }), [])
  },
})

Deno.test({
  name: 'typecheck - two tags that give one service compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const toOperation = (tag: string) => ({
      get: { tags: [tag], responses: { '204': { description: 'done' } } },
    })

    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'Tags', version: '1.0.0' },
      paths: { '/a': toOperation('pet store'), '/b': toOperation('pet-store') },
    })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'api/Api.java',
      'api/PetStoreService.java',
    ])

    assertEquals(await checkJava({ name: 'api', artifacts, baseFiles }), [])
  },
})

Deno.test({
  name: 'typecheck - two tags that give one service and two accessors compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'Tags', version: '1.0.0' },
      paths: {
        '/a': { get: { tags: ['DNSSEC'], responses: { '204': { description: 'done' } } } },
        '/b': { get: { tags: ['DNS SEC'], responses: { '204': { description: 'done' } } } },
      },
    })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'api/Api.java',
      'api/DNSSECService.java',
    ])

    assertEquals(await checkJava({ name: 'api', artifacts, baseFiles }), [])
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
        '/orders/': toPath(),
        '/a/{user_id}': toPath('user_id'),
        '/a/{user-id}': toPath('user-id'),
      },
    })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'api/Api.java',
      'api/ThingsService.java',
    ])

    assertEquals(await checkJava({ name: 'api', artifacts, baseFiles }), [])
  },
})

Deno.test({
  name: 'typecheck - an SDK with an operation that the run leaves out compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'Tags', version: '1.0.0' },
      paths: {
        '/a': { get: { tags: ['DNSSEC'], responses: { '204': { description: 'done' } } } },
        '/b': { get: { tags: ['DNS SEC'], responses: { '204': { description: 'done' } } } },
      },
    }, { '/a': { get: [] } })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'api/Api.java',
      'api/DNSSECService.java',
    ])

    assertEquals(await checkJava({ name: 'api', artifacts, baseFiles }), [])
  },
})
