/**
 * The ground-truth gate: compile the generated controllers, scaffolds and
 * models with `kotlinc`, with each warning as an error. A pinned string is
 * just as happy to pin Kotlin that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, `kotlinc` on the PATH, and the jars
 * in `KOTLIN_CLASSPATH`: `jackson-annotations`, `jackson-databind`,
 * `jackson-core`, `spring-web`, `spring-core` and `spring-context`.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { cakeShopMainDocument, checkKotlin } from '@skmtc/test-support'
import { generate } from './generate.ts'

/** A component schema with the name of the error class of the generator. */
const apiErrorDocument = {
  openapi: '3.0.0',
  info: { title: 'Tags', version: '1.0.0' },
  paths: {
    '/p0': { get: { tags: ['pets'], responses: { '200': { description: 'ok' } } } }
  },
  components: {
    schemas: { ApiError: { type: 'object', properties: { code: { type: 'string' } } } }
  }
}

const folder = 'server/src/main/kotlin/com/example/api'

/** The file of the error class and its handler. */
const handlerFile = `${folder}/ApiError.generated.kt`

// The models are in the package of the services, so the error class gets a counter.
const generateApiError = () => {
  return generate({
    document: apiErrorDocument,
    springPackage: 'com.example.api',
    modelsPackage: 'com.example.api'
  })
}

Deno.test({
  name: 'typecheck - the services, scaffolds and models of Cake Shop Main compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate({
      document: cakeShopMainDocument,
      springPackage: 'com.example.spring',
      modelsPackage: 'com.example.models'
    })

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 37)

    assertEquals(await checkKotlin({ artifacts }), [])
  }
})

Deno.test({
  name: 'typecheck - a model named ApiError, in the package of the services, compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generateApiError()

    // A failed run renders no files, and nothing then fails the check. The
    // model ApiError is in the file of the error class.
    assertEquals(Object.keys(artifacts).toSorted(), [
      handlerFile,
      `${folder}/DefaultPetsService.generated.kt`,
      `${folder}/PetsApi.generated.kt`
    ])

    assertEquals(await checkKotlin({ artifacts }), [])
  }
})

// A check that always passes would pass the test above too.
Deno.test({
  name: 'typecheck - the handler of the error class fails the check when it names the model ApiError',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generateApiError()

    const handler = artifacts[handlerFile]

    assertStringIncludes(handler, 'body(ApiError2(')

    const failures = await checkKotlin({
      artifacts: { ...artifacts, [handlerFile]: handler.replace('body(ApiError2(', 'body(ApiError(') }
    })

    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0], 'kotlinc failed:')
    assertStringIncludes(failures[0], 'ApiError.generated.kt')
  }
})
