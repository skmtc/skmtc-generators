/**
 * The ground-truth gate: compile the generated project with the
 * hand-written client, with warnings as errors, and call the pet store
 * SDK and the wire SDK against a fake server. A pinned string is just as
 * happy to pin C# that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `dotnet` on the PATH.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkCsharp } from '@skmtc/test-support'
import { edge } from '@skmtc/test-support/documents/edge.csharp-http'
import { generate } from './generate.ts'
import { petstore } from '@skmtc/test-support/documents/petstore'
import { wire } from '@skmtc/test-support/documents/wire.csharp-http'

const baseFiles = [new URL('../base-files/', import.meta.url)]

/** The fake server of both programs. */
const withFakeServer = async (artifacts: Record<string, string>) => ({
  ...artifacts,
  'FakeServer.cs': await Deno.readTextFile(
    new URL('./FakeServer.cs', import.meta.url),
  ),
})

Deno.test({
  name:
    'typecheck - the pet store SDK compiles, and answers as the document says',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(petstore)

    // Also fails when a file that `SdkProgram.cs` does not need is missing.
    assertEquals(Object.keys(artifacts).length, 7)

    assertEquals(
      await checkCsharp({
        artifacts: await withFakeServer(artifacts),
        baseFiles,
        program: new URL('./SdkProgram.cs', import.meta.url),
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
      'Api/ApiClientServices.generated.cs',
      'Api/ServiceStatusService.generated.cs',
      'Api/Thing.generated.cs',
      'Api/ThingKind.generated.cs',
      'Api/ThingsService.generated.cs',
    ])

    assertEquals(
      await checkCsharp({
        artifacts: await withFakeServer(artifacts),
        baseFiles,
        program: new URL('./WireProgram.cs', import.meta.url),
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
    // The parser makes the object of the multipart body a component, so
    // it is a model, though no method sends it.
    assertEquals(Object.keys(artifacts).toSorted(), [
      'Api/ApiClientServices.generated.cs',
      'Api/CreateApiFilesBody.generated.cs',
      'Api/FilesService.generated.cs',
      'Api/HttpClientService.generated.cs',
      'Api/JsonService.generated.cs',
      'Api/RequestService.generated.cs',
    ])

    assertEquals(await checkCsharp({ artifacts, baseFiles }), [])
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
    assertEquals(Object.keys(artifacts).length, 29)

    assertEquals(await checkCsharp({ artifacts, baseFiles }), [])
  },
})

Deno.test({
  name: 'typecheck - two operations that give one method of a service compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'One', version: '1.0.0' },
      paths: {
        '/pets/id': {
          get: { tags: ['pets'], responses: { '204': { description: 'none' } } },
        },
        '/pets/{id}': {
          get: {
            tags: ['pets'],
            parameters: [
              {
                name: 'id',
                in: 'path',
                required: true,
                schema: { type: 'string' },
              },
            ],
            responses: { '204': { description: 'none' } },
          },
        },
      },
    })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'Api/ApiClientServices.generated.cs',
      'Api/PetsService.generated.cs',
    ])

    assertEquals(await checkCsharp({ artifacts, baseFiles }), [])
  },
})

Deno.test({
  name: 'typecheck - a service and a model of one name compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'One', version: '1.0.0' },
      paths: {
        '/pets': {
          get: { tags: ['pets'], responses: { '204': { description: 'none' } } },
        },
      },
      components: {
        schemas: {
          PetsService: {
            type: 'object',
            properties: { name: { type: 'string' } },
          },
        },
      },
    })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'Api/ApiClientServices.generated.cs',
      'Api/PetsService.generated.cs',
      'Api/PetsService2.generated.cs',
    ])

    assertEquals(await checkCsharp({ artifacts, baseFiles }), [])
  },
})
