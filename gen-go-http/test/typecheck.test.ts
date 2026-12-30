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
import { cakeShopMainDocument, checkGo } from '@skmtc/test-support'
import { edge } from '@skmtc/test-support/documents/edge.go-http'
import { generate } from './generate.ts'
import { petstore } from '@skmtc/test-support/documents/petstore'
import { wire } from '@skmtc/test-support/documents/wire.go-http'

const baseFiles = [new URL('../base-files/', import.meta.url)]

Deno.test({
  name: 'typecheck - the pet store SDK compiles, and answers as the document says',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(petstore)

    // Also fails when a file that `sdk_test.go` does not need is missing.
    assertEquals(Object.keys(artifacts).length, 8)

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
      'api/delete_api_objects_filters_param_items.generated.go',
      'api/get_api_convert_json_response.generated.go',
      'api/get_api_events_at_ids_ref_created_param.generated.go',
      'api/get_api_events_at_ids_ref_ref_param.generated.go',
      'api/get_api_objects_x_obj_param.generated.go',
      'api/get_api_search_filter_param.generated.go',
      'api/page_response.generated.go',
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
      'api/create_api_files_body.generated.go',
      'api/files_service.generated.go',
      'api/request_service.generated.go',
      'api/services.go',
    ])

    assertEquals(await checkGo({ name: 'api', artifacts, baseFiles }), [])
  },
})

// The output in `cake-shop/` is this run's output (`cakeShop.test.ts`), so the
// methods that the README shows compile.
Deno.test({
  name: 'typecheck - the output for Cake Shop Main compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(cakeShopMainDocument)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 34)

    assertEquals(await checkGo({ name: 'api', artifacts, baseFiles }), [])
  },
})

Deno.test({
  name: 'typecheck - two operations that give one method name compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const limit = { name: 'limit', in: 'query', schema: { type: 'string' } }
    const id = { name: 'id', in: 'path', required: true, schema: { type: 'string' } }
    const toOperation = (parameters: unknown[]) => ({
      get: { tags: ['pets'], parameters, responses: { '204': { description: 'done' } } },
    })
    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'One name', version: '1.0.0' },
      paths: { '/pets/{id}': toOperation([id, limit]), '/pets/id': toOperation([limit]) },
    })

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 2)

    assertEquals(await checkGo({ name: 'api', artifacts, baseFiles }), [])
  },
})

Deno.test({
  name: 'typecheck - a tag beside a model of the service name compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const schema = { $ref: '#/components/schemas/WebService' }
    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'One name', version: '1.0.0' },
      paths: {
        '/w': {
          get: {
            tags: ['web'],
            parameters: [{ name: 'limit', in: 'query', schema: { type: 'string' } }],
            responses: { '200': { description: 'ok', content: { 'application/json': { schema } } } },
          },
        },
      },
      components: {
        schemas: { WebService: { type: 'object', properties: { a: { type: 'string' } } } },
      },
    })

    // The model and the service are in one file. A failed run renders no files.
    assertEquals(Object.keys(artifacts).toSorted(), ['api/services.go', 'api/web_service.generated.go'])

    assertEquals(await checkGo({ name: 'api', artifacts, baseFiles }), [])
  },
})
