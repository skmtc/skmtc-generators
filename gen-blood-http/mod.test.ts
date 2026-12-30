/**
 * Engine gate: Cake Shop runs through the real pipeline with both
 * generators. `cakeShop.test.ts` compares the output for the main document,
 * so these tests have what that document does not. `test/sdk_tests.blood`
 * calls the output.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { assertNoResultErrors } from '@skmtc/test-support'
import { cakeShops } from '@skmtc/test-support/documents/cakeShops'
import { generate } from './test/generate.ts'

const { artifacts: names } = generate(cakeShops['names 3.1'])

Deno.test('every document of Cake Shop runs with no error of the generators', () => {
  for (const document of Object.values(cakeShops)) {
    assertNoResultErrors(generate(document).manifest)
  }
})

Deno.test('two tags that give one name are one service, and no tag is the default one', () => {
  assertEquals(names['shop/gift_cards_api.blood'].match(/^ {4}fn /gm)?.length, 2)
  assertStringIncludes(names['shop/default_api.blood'], 'pub service DefaultApi {')
})

Deno.test('a list in the query repeats, and a list in another form is the text of the caller', () => {
  assertStringIncludes(
    names['shop/wire_api.blood'],
    'fn get_api_wire_array(counts: Vec<i64>, piped: Option<str>, spaced: Option<str>, x_trace: Option<str>) -> ()',
  )
})

Deno.test('an enum of a parameter has its text in one place', () => {
  const values = names['shop/parameter_values.blood']

  assertStringIncludes(names['shop/wire_api.blood'], 'order: Option<GetApiWireEnumOrderParam>')
  assertEquals(values.match(/for GetApiWireEnumOrderParam \{/g)?.length, 1)
})

Deno.test('a keyword and a sign in the name of a parameter keep their name in the request', () => {
  assertStringIncludes(names['shop/names_api.blood'], 'self_: "self"')
  assertStringIncludes(names['shop/names_api.blood'], 'filter: "$$filter"')
  assertStringIncludes(names['shop/names_api.blood'], '@http.get(path: "/names/case/{cake_id}"')
})

Deno.test('a body of another JSON media type takes the media type of the caller', () => {
  assertStringIncludes(
    names['shop/bodies_api.blood'],
    `    @http.headers(content_type: "Content-Type")
    @http.body(body)
    fn patch_api_bodies_merge_patch(content_type: str, body: BodyPatch) -> ()`,
  )
})

Deno.test('a result is JSON, nothing, or the response as it came', () => {
  const responses = names['shop/responses_api.blood']

  assertStringIncludes(responses, 'fn get_api_responses_strings() -> Vec<str>')
  // A `str` would keep the quotes of the JSON.
  assertStringIncludes(responses, 'fn get_api_responses_date_time() -> std.json.Value')
  assertStringIncludes(responses, 'fn get_api_responses_text() -> http.Response')
  assertStringIncludes(responses, 'fn delete_api_responses_no_content_with_body() -> ()')
})

Deno.test('a path with two placeholders in one segment is in no service', () => {
  assertEquals(names['shop/paths_api.blood'].includes('ranges'), false)
})

/** The service of a document that has a `GET` for each of these paths, with its path parameters. */
const toService = (paths: Record<string, string[]>): string => {
  const { artifacts } = generate({
    openapi: '3.1.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: Object.fromEntries(
      Object.entries(paths).map(([path, parameters]) => [path, {
        get: {
          parameters: parameters.map((name) => ({
            name,
            in: 'path',
            required: true,
            schema: { type: 'string' },
          })),
          responses: { 204: { description: 'Done' } },
        },
      }]),
    ),
  })

  return artifacts['shop/default_api.blood']
}

Deno.test('two path parameters that give one Blood name keep their places in the path', () => {
  assertStringIncludes(
    toService({ '/cakes/{cakeId}/{cake_id}': ['cakeId', 'cake_id'] }),
    '@http.get(path: "/cakes/{cake_id}/{cake_id2}"',
  )
})

Deno.test('a string with one value in a response has the name of its operation', () => {
  const { artifacts } = generate({
    openapi: '3.1.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/shop/status': {
        get: {
          responses: {
            200: {
              description: 'The status',
              content: { 'application/json': { schema: { type: 'string', enum: ['open'] } } },
            },
          },
        },
      },
    },
  })

  assertStringIncludes(
    artifacts['shop/default_api.blood'],
    'fn get_api_shop_status() -> GetApiShopStatusResponse',
  )
})

Deno.test('a placeholder that the document does not declare stays in the path, for blood check to report', () => {
  assertStringIncludes(
    toService({ '/cakes/{cakeId}/{sliceId}': ['cakeId'] }),
    '@http.get(path: "/cakes/{cake_id}/{sliceId}"',
  )
})

Deno.test('every file has the suffix of generated files by default', () => {
  const files = Object.keys(generate(cakeShops['main 3.1'], {}).artifacts)

  assertEquals(files.includes('shop/parameter_values.generated.blood'), true)
  assertEquals(files.filter((file) => !file.endsWith('.generated.blood')), [])
})

Deno.test('a model with the name of a service: the service has a counter, and is in the file of its name', () => {
  const { artifacts, manifest } = generate({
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
                'application/json': { schema: { $ref: '#/components/schemas/PetsApi' } },
              },
            },
          },
        },
      },
    },
    components: {
      schemas: {
        PetsApi: { type: 'object', properties: { name: { type: 'string' } } },
      },
    },
  })

  assertNoResultErrors(manifest)
  assertEquals(Object.keys(artifacts).toSorted(), ['shop/pets_api.blood', 'shop/pets_api2.blood'])
  assertStringIncludes(artifacts['shop/pets_api.blood'], 'pub struct PetsApi ')
  assertStringIncludes(artifacts['shop/pets_api2.blood'], 'pub service PetsApi2 {')
  assertStringIncludes(JSON.stringify(manifest.parseIssues), 'DUPLICATE_NAME')
})
