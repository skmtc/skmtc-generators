/**
 * The ground-truth gate: compile the output for each document of Cake Shop
 * with Blood, and run `sdk_tests.blood` over the output for the main one. A
 * pinned string is just as happy to pin Blood that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `blood` on the PATH.
 */
import { assertEquals, assertNotEquals, assertStringIncludes } from '@std/assert'
import { checkBlood } from '@skmtc/test-support'
import { cakeShops } from '@skmtc/test-support/documents/cakeShops'
import { generate } from './generate.ts'

const packageFiles = [new URL('./package.blood', import.meta.url), new URL('./package.lock', import.meta.url)]

// Blood refuses a path with `*`: "Limits" of the README. The last test checks
// that it does.
const skip = [{ '@skmtc/gen-blood-http': { '/paths/cakes*': { get: [] } } }]

for (const [name, document] of Object.entries(cakeShops)) {
  Deno.test({
    name: `typecheck - the SDK of Cake Shop ${name} compiles`,
    ignore: Deno.env.get('TYPECHECK') !== '1',
    fn: async () => {
      const { artifacts } = generate(document, { generatedSuffix: '', skip })

      // A failed run renders no files, and nothing then fails the check.
      assertNotEquals(Object.keys(artifacts), [])

      assertEquals(await checkBlood({ name: 'shop', artifacts, packageFiles }), [])
    },
  })
}

Deno.test({
  name: 'typecheck - the SDK of Cake Shop does what the document says',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(cakeShops['main 3.1'])
    const test = new URL('./sdk_tests.blood', import.meta.url)

    assertEquals(await checkBlood({ name: 'shop', artifacts, packageFiles, test }), [])
  },
})

Deno.test({
  name: 'typecheck - Blood refuses a path with `*`',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(cakeShops['names 3.1'])
    const failures = await checkBlood({ name: 'shop', artifacts, packageFiles })

    assertStringIncludes(failures.join('\n'), '/paths/cakes*')
  },
})

Deno.test({
  name: 'typecheck - a model with the name of a service compiles',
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

    assertEquals(Object.keys(artifacts).toSorted(), ['shop/pets_api.blood', 'shop/pets_api2.blood'])

    assertEquals(await checkBlood({ name: 'shop', artifacts, packageFiles }), [])
  },
})
