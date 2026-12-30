/**
 * Step-2 unit gate (note 23): the tag-grouping accumulator and the
 * method builder over a parse fixture, through the real pipeline —
 * gen-kotlin-spring running ALONE (primitive + inline shapes only; the
 * ref-typed worked example beside gen-kotlin is the step-3 e2e).
 */
import { assertEquals, assertStringIncludes, assertThrows } from '@std/assert'
import * as v from 'valibot'
import { Present } from '@skmtc/core/Nothing'
import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import type { GeneratorEnrichments } from '@skmtc/core/Enrichments'
import type { SkipPaths } from '@skmtc/core/Settings'
import type { OpenAPIV3 } from 'openapi-types'
import springEntry from '../src/mod.ts'
import kotlinJacksonEntry from '@skmtc/gen-kotlin-jackson'
import { generatorConfigSchema } from '../src/enrichments.ts'
import { assertHasResultError, assertNoResultErrors } from '@skmtc/test-support'

const documentObject: OpenAPIV3.Document = {
  openapi: '3.0.0',
  info: { title: 'Fixture API', version: '1.0.0' },
  paths: {
    '/users/{id}': {
      get: {
        tags: ['users'],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'verbose', in: 'query', schema: { type: 'boolean' } }
        ],
        responses: {
          '200': {
            description: 'ok',
            content: { 'application/json': { schema: { type: 'string' } } }
          }
        }
      }
    },
    '/users': {
      post: {
        tags: ['users'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { name: { type: 'string' } },
                required: ['name']
              }
            }
          }
        },
        responses: { '201': { description: 'created' } }
      }
    },
    '/ping': {
      head: {
        tags: ['health'],
        responses: { '200': { description: 'ok' } }
      }
    },
    '/status': {
      get: {
        tags: ['health', 'ops'],
        responses: { '200': { description: 'ok' } }
      }
    },
    '/untagged': {
      get: {
        responses: { '200': { description: 'ok' } }
      }
    }
  }
}

const enumParamDocument: OpenAPIV3.Document = {
  openapi: '3.0.0',
  info: { title: 'enum-param', version: '0.0.0' },
  paths: {
    '/users/{id}': {
      get: {
        tags: ['users'],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['active', 'inactive'] } }
        ],
        responses: { '200': { description: 'ok' } }
      }
    }
  }
}

type RunFixtureOptions = {
  document?: OpenAPIV3.Document
  springEnrichment?: Record<string, unknown>
  /**
   * Drop the model peer's REQUIRED `basePackage` — the misconfiguration
   * a spring-only consumer meets first, since jackson is a transitive
   * dependency they never installed.
   */
  withoutJacksonConfig?: boolean
  /** The operations that the run leaves out. */
  skip?: SkipPaths
}

const runFixture = ({
  document = documentObject,
  springEnrichment,
  withoutJacksonConfig = false,
  skip = {}
}: RunFixtureOptions = {}) => {
  const springConfig = springEnrichment ?? { _generator: { basePackage: 'com.example.spring' } }

  // jackson's basePackage is a REQUIRED generator-scope enrichment, read
  // by the value layer even when its transform isn't registered — the
  // `alone` runs still emit DTO types through its router.
  const enrichments: GeneratorEnrichments = withoutJacksonConfig
    ? { '@skmtc/gen-kotlin-spring': springConfig }
    : {
        '@skmtc/gen-kotlin-spring': springConfig,
        '@skmtc/gen-kotlin-jackson': { _generator: { basePackage: 'com.example.models' } }
      }

  return toArtifacts({
    traceId: 'gen-kotlin-spring-unit',
    spanId: 'fixture',
    startAt: Date.now(),
    document: { type: 'oas', value: document },
    settings: {
      basePath: './server/src/main/kotlin',
      // gen-kotlin-jackson's entry is in the stack, as core needs it, and
      // skipped, so the run writes only the DTOs that the API refers to.
      skip: ['@skmtc/gen-kotlin-jackson', { '@skmtc/gen-kotlin-spring': skip }],
      enrichments
    },
    stackTrail: new StackTrail([]),
    silent: true,
    toGeneratorConfigMap: () => ({
      // @ts-expect-error - entry vs the generic config map (the known variance gap)
      '@skmtc/gen-kotlin-spring': springEntry,
      // @ts-expect-error - entry vs the generic config map (the known variance gap)
      '@skmtc/gen-kotlin-jackson': kotlinJacksonEntry
    })
  })
}

Deno.test('one interface per tag — untagged → DefaultApi, multi-tag joins its FIRST tag only', () => {
  const { artifacts, manifest } = runFixture()

  assertEquals(Object.keys(artifacts).sort(), [
    'server/src/main/kotlin/com/example/models/CreateApiUsersBody.generated.kt',
    'server/src/main/kotlin/com/example/spring/ApiError.generated.kt',
    'server/src/main/kotlin/com/example/spring/DefaultApi.generated.kt',
    'server/src/main/kotlin/com/example/spring/HealthApi.generated.kt',
    'server/src/main/kotlin/com/example/spring/UsersApi.generated.kt'
  ])

  assertEquals(manifest.parseIssues.filter(issue => issue.level === 'error'), [])
  assertNoResultErrors(manifest)
})

Deno.test('UsersApi accumulates methods in document order — params, body, return type, stackTrail-named body sibling', () => {
  const { artifacts } = runFixture()

  assertEquals(
    artifacts['server/src/main/kotlin/com/example/spring/UsersApi.generated.kt'],
    'package com.example.spring\n' +
      '\n' +
      'import com.example.models.CreateApiUsersBody\n' +
      'import org.springframework.http.HttpStatus\n' +
      'import org.springframework.web.bind.annotation.GetMapping\n' +
      'import org.springframework.web.bind.annotation.PathVariable\n' +
      'import org.springframework.web.bind.annotation.PostMapping\n' +
      'import org.springframework.web.bind.annotation.RequestBody\n' +
      'import org.springframework.web.bind.annotation.RequestParam\n' +
      'import org.springframework.web.bind.annotation.ResponseStatus\n' +
      'import org.springframework.web.bind.annotation.RestController\n' +
      '\n' +
      'interface UsersService {\n' +
      'fun getUsersId(id: String, verbose: Boolean? = null): String\n' +
      '\n' +
      'fun postUsers(body: CreateApiUsersBody)\n' +
      '}\n' +
      '\n' +
      '@RestController\n' +
      'class UsersController(\n' +
      '    private val service: UsersService\n' +
      ') {\n' +
      '@GetMapping("/users/{id}")\n' +
      'fun getUsersId(@PathVariable("id") id: String, @RequestParam("verbose") verbose: Boolean?): String = service.getUsersId(id, verbose)\n' +
      '\n' +
      '@PostMapping("/users")\n' +
      '@ResponseStatus(HttpStatus.CREATED)\n' +
      'fun postUsers(@RequestBody body: CreateApiUsersBody) = service.postUsers(body)\n' +
      '}\n'
  )

  // The synthesized body class lives in its OWN models-package file
  // (every synthesized declaration shares one placement policy), and
  // the API file above imports it across packages.
  assertEquals(
    artifacts['server/src/main/kotlin/com/example/models/CreateApiUsersBody.generated.kt'],
    'package com.example.models\n' +
      '\n' +
      'data class CreateApiUsersBody(\n' +
      '    val name: String\n' +
      ')\n'
  )
})

Deno.test('non-mapping methods fall back to @RequestMapping; no-content responses omit the return type', () => {
  const { artifacts } = runFixture()

  assertEquals(
    artifacts['server/src/main/kotlin/com/example/spring/HealthApi.generated.kt'],
    'package com.example.spring\n' +
      '\n' +
      'import org.springframework.web.bind.annotation.GetMapping\n' +
      'import org.springframework.web.bind.annotation.RequestMapping\n' +
      'import org.springframework.web.bind.annotation.RequestMethod\n' +
      'import org.springframework.web.bind.annotation.RestController\n' +
      '\n' +
      'interface HealthService {\n' +
      'fun headPing()\n' +
      '\n' +
      'fun getStatus()\n' +
      '}\n' +
      '\n' +
      '@RestController\n' +
      'class HealthController(\n' +
      '    private val service: HealthService\n' +
      ') {\n' +
      '@RequestMapping(method = [RequestMethod.HEAD], path = ["/ping"])\n' +
      'fun headPing() = service.headPing()\n' +
      '\n' +
      '@GetMapping("/status")\n' +
      'fun getStatus() = service.getStatus()\n' +
      '}\n'
  )
})

Deno.test('untagged operations land in DefaultApi', () => {
  const { artifacts } = runFixture()

  assertEquals(
    artifacts['server/src/main/kotlin/com/example/spring/DefaultApi.generated.kt'],
    'package com.example.spring\n' +
      '\n' +
      'import org.springframework.web.bind.annotation.GetMapping\n' +
      'import org.springframework.web.bind.annotation.RestController\n' +
      '\n' +
      'interface DefaultService {\n' +
      'fun getUntagged()\n' +
      '}\n' +
      '\n' +
      '@RestController\n' +
      'class DefaultController(\n' +
      '    private val service: DefaultService\n' +
      ') {\n' +
      '@GetMapping("/untagged")\n' +
      'fun getUntagged() = service.getUntagged()\n' +
      '}\n'
  )
})

Deno.test('an inline enum query parameter names by the PARAMETER name, stably', () => {
  // The parser makes the enum of a parameter a component, named from the
  // operation and the parameter NAME: the enum class is
  // GetApiUsersIdStatusParam (not an index-derived name), it lands in
  // the models package, and the signature references it across packages.
  // The unrelated `page` parameter ahead of `status` proves the name
  // reorder-stable.
  const { artifacts, manifest } = runFixture({ document: enumParamDocument })

  assertNoResultErrors(manifest)

  assertEquals(
    artifacts['server/src/main/kotlin/com/example/models/GetApiUsersIdStatusParam.generated.kt'],
    'package com.example.models\n' +
      '\n' +
      'import com.fasterxml.jackson.annotation.JsonProperty\n' +
      '\n' +
      'enum class GetApiUsersIdStatusParam {\n' +
      '    @JsonProperty("active")\n' +
      '    ACTIVE,\n' +
      '    @JsonProperty("inactive")\n' +
      '    INACTIVE\n' +
      '}\n'
  )
  assertStringIncludes(
    artifacts['server/src/main/kotlin/com/example/spring/UsersApi.generated.kt'],
    '@RequestParam("status") status: GetApiUsersIdStatusParam?'
  )
})

Deno.test('basePackage segments are validated by the config schema', () => {
  assertThrows(
    () => v.parse(generatorConfigSchema, { basePackage: 'com.example.object' }),
    Error,
    'Kotlin package name'
  )

  assertThrows(
    () => v.parse(generatorConfigSchema, { basePackage: 'com.my-models' }),
    Error,
    'Kotlin package name'
  )
})

Deno.test('serviceMethodName enrichment renames the seam and the delegation in lockstep', () => {
  const { artifacts } = runFixture({
    springEnrichment: {
      _generator: { basePackage: 'com.example.spring' },
      '/users/{id}': { get: { main: { serviceMethodName: 'getUser' } } }
    }
  })

  const usersApi = artifacts['server/src/main/kotlin/com/example/spring/UsersApi.generated.kt']

  assertStringIncludes(usersApi, 'fun getUser(id: String, verbose: Boolean? = null): String')
  assertStringIncludes(usersApi, ' = service.getUser(id, verbose)')
  assertEquals(usersApi.includes('getUsersId'), false)
})

Deno.test('a variant other than main is not supported: an operation has one method', () => {
  const { artifacts, manifest } = runFixture({
    springEnrichment: {
      _generator: { basePackage: 'com.example.spring' },
      '/users/{id}': { get: { main: {}, short: { serviceMethodName: 'getShortUser' } } }
    }
  })

  const usersApi = artifacts['server/src/main/kotlin/com/example/spring/UsersApi.generated.kt']

  // The trap: a second `@GetMapping("/users/{id}")`, which Spring refuses at startup.
  assertEquals(usersApi.split('@GetMapping("/users/{id}")').length - 1, 1)
  assertEquals(usersApi.includes('getShortUser'), false)
  // The trap: `success` for a variant with no output.
  assertStringIncludes(JSON.stringify(manifest.results), '"main":"success","short":"notSupported"')
})

Deno.test('the error channel renders once: ApiError + advice, byte-pinned', () => {
  const { artifacts } = runFixture()

  assertEquals(
    artifacts['server/src/main/kotlin/com/example/spring/ApiError.generated.kt'],
    'package com.example.spring\n' +
      '\n' +
      'import org.springframework.http.ResponseEntity\n' +
      'import org.springframework.web.bind.annotation.ExceptionHandler\n' +
      'import org.springframework.web.bind.annotation.RestControllerAdvice\n' +
      'import org.springframework.web.server.ResponseStatusException\n' +
      '\n' +
      '/** The wire shape every handled error renders to. */\n' +
      'data class ApiError(\n' +
      '    val status: Int,\n' +
      '    val message: String? = null\n' +
      ')\n' +
      '\n' +
      '/** Maps ResponseStatusException thrown by service implementations to ApiError bodies. */\n' +
      '@RestControllerAdvice\n' +
      'class ApiErrorHandler {\n' +
      '    @ExceptionHandler(ResponseStatusException::class)\n' +
      '    fun handleResponseStatus(exception: ResponseStatusException): ResponseEntity<ApiError> = ResponseEntity.status(exception.statusCode).body(ApiError(exception.statusCode.value(), exception.reason))\n' +
      '}\n'
  )
})

Deno.test('the model peer basePackage is REQUIRED — omitting it fails the run, naming the setting', () => {
  // gen-kotlin-jackson is a transitive dependency a spring-only consumer
  // never installs, yet its `basePackage` is read by the value layer on
  // every schema that needs a named declaration. Only the inline-object
  // body reaches that path, but a generate error fails the whole run: no
  // UsersApi that silently lost its POST endpoint, and a message that says
  // which setting to add.
  const { artifacts, manifest } = runFixture({ withoutJacksonConfig: true })

  assertHasResultError(manifest)
  assertEquals(artifacts, {})
  assertStringIncludes(
    manifest.parseIssues.find(issue => issue.type === 'RUN_FAILED')?.message ?? '',
    `'@skmtc/gen-kotlin-jackson → _generator': gen-kotlin-jackson needs _generator.basePackage, the Kotlin package every model is written to, e.g. "com.acme.api"`
  )
})

Deno.test('Accept, Content-Type and Authorization headers are ignored, per the Parameter Object', () => {
  const document: OpenAPIV3.Document = {
    openapi: '3.0.0',
    info: { title: 'ignored-headers', version: '1.0.0' },
    paths: {
      '/things': {
        get: {
          tags: ['things'],
          parameters: [
            { name: 'Authorization', in: 'header', required: true, schema: { type: 'string' } },
            { name: 'accept', in: 'header', schema: { type: 'string' } },
            { name: 'Content-Type', in: 'header', schema: { type: 'string' } },
            { name: 'X-Request-Id', in: 'header', required: true, schema: { type: 'string' } }
          ],
          responses: { '204': { description: 'ok' } }
        }
      }
    }
  }

  const { artifacts } = runFixture({ document })
  const api = artifacts['server/src/main/kotlin/com/example/spring/ThingsApi.generated.kt']

  // The one header the document may bind, with its wire name preserved.
  assertStringIncludes(api, 'fun getThings(xRequestId: String)')
  assertStringIncludes(api, '@RequestHeader("X-Request-Id") xRequestId: String')

  // Governed by securitySchemes and by the operation's content instead —
  // matched case-insensitively, as HTTP header names are.
  assertEquals(api.includes('authorization'), false)
  assertEquals(api.includes('Accept'), false)
  assertEquals(api.includes('contentType'), false)
})

Deno.test('a query parameter gets a valid Kotlin name, and @RequestParam keeps its document name', () => {
  const document: OpenAPIV3.Document = {
    openapi: '3.0.0',
    info: { title: 'parameter-names', version: '1.0.0' },
    paths: {
      '/things': {
        get: {
          tags: ['things'],
          parameters: [
            { name: 'by', in: 'query', schema: { type: 'string' } },
            { name: '-', in: 'query', schema: { type: 'string' } }
          ],
          responses: { '204': { description: 'ok' } }
        }
      }
    }
  }

  const { artifacts, manifest } = runFixture({ document })

  assertNoResultErrors(manifest)
  assertEquals(
    artifacts['server/src/main/kotlin/com/example/spring/ThingsApi.generated.kt'],
    'package com.example.spring\n' +
      '\n' +
      'import org.springframework.http.HttpStatus\n' +
      'import org.springframework.web.bind.annotation.GetMapping\n' +
      'import org.springframework.web.bind.annotation.RequestParam\n' +
      'import org.springframework.web.bind.annotation.ResponseStatus\n' +
      'import org.springframework.web.bind.annotation.RestController\n' +
      '\n' +
      'interface ThingsService {\n' +
      'fun getThings(`by`: String? = null, `_`: String? = null)\n' +
      '}\n' +
      '\n' +
      '@RestController\n' +
      'class ThingsController(\n' +
      '    private val service: ThingsService\n' +
      ') {\n' +
      '@GetMapping("/things")\n' +
      '@ResponseStatus(HttpStatus.NO_CONTENT)\n' +
      'fun getThings(@RequestParam("by") `by`: String?, @RequestParam("-") `_`: String?) = service.getThings(`by`, `_`)\n' +
      '}\n'
  )
})

Deno.test('a request body with no `required` is optional: nullable, and null by default in the service', () => {
  // `requestBody.required` is false when absent, and most documents leave
  // it out. A body rendered as required would refuse a request the document allows.
  const document: OpenAPIV3.Document = {
    openapi: '3.0.0',
    info: { title: 'optional-body', version: '1.0.0' },
    paths: {
      '/things': {
        post: {
          tags: ['things'],
          requestBody: {
            content: { 'application/json': { schema: { type: 'string' } } }
          },
          responses: { '204': { description: 'ok' } }
        }
      }
    }
  }

  const { artifacts } = runFixture({ document })
  const api = artifacts['server/src/main/kotlin/com/example/spring/ThingsApi.generated.kt']

  assertStringIncludes(api, 'fun postThings(body: String? = null)')
  assertStringIncludes(api, 'fun postThings(@RequestBody body: String?) = service.postThings(body)')
})

Deno.test('routePrefix becomes a class-level mapping, stated once per controller', () => {
  const { artifacts } = runFixture({
    springEnrichment: { _generator: { basePackage: 'com.example.spring', routePrefix: '/v2' } }
  })
  const api = artifacts['server/src/main/kotlin/com/example/spring/UsersApi.generated.kt']

  assertStringIncludes(api, '@RestController\n@RequestMapping("/v2")')
  // Method mappings stay exactly the paths the document declares.
  assertStringIncludes(api, '@GetMapping("/users/{id}")')
})

Deno.test('no routePrefix, no mapping — the common document needs no prefix', () => {
  const { artifacts } = runFixture()
  const api = artifacts['server/src/main/kotlin/com/example/spring/UsersApi.generated.kt']

  assertEquals(api.includes('@RequestMapping'), false)
  assertStringIncludes(api, '@GetMapping("/users/{id}")')
})

Deno.test('a routePrefix that is not a path prefix fails the config schema', () => {
  const parse = (routePrefix: string) =>
    v.parse(generatorConfigSchema, { basePackage: 'com.example.spring', routePrefix })

  assertEquals(parse('/api').routePrefix, new Present('/api'))
  assertEquals(parse('/api/v2').routePrefix, new Present('/api/v2'))
  // A trailing slash would double the separator; a bare segment is not a path.
  assertThrows(() => parse('/api/'))
  assertThrows(() => parse('api'))
  assertThrows(() => parse('/'))
  assertThrows(() => parse('//api'))
  // The value lands inside a Kotlin string literal, so anything that could
  // close it early or open a second `@RequestMapping` argument is refused.
  assertThrows(() => parse('/api"'))
  assertThrows(() => parse('/api\\'))
  assertThrows(() => parse('/api" , path = "/elsewhere'))
  assertThrows(() => parse('/a b'))
})

/** A document with one operation for each tag. */
const toTagsDocument = (tags: string[]): OpenAPIV3.Document => ({
  openapi: '3.0.0',
  info: { title: 'Tags', version: '1.0.0' },
  paths: Object.fromEntries(
    tags.map((tag, index) => [
      `/p${index}`,
      { get: { tags: [tag], responses: { '200': { description: 'ok' } } } }
    ])
  )
})

// The params of the service held the tag as the document writes it, so two
// tags that give one name gave one service with two params, and the run stopped.
const oneServiceTags: [string, string, string][] = [
  ['pets', 'Pets', 'Pets'],
  ['Default', 'default', 'Default'],
  ['OAuth2', 'OAuth 2', 'OAuth2'],
  ['user-items', 'user_items', 'UserItems'],
  // A name keeps no letter of these tags.
  ['用户', '订单', '']
]

oneServiceTags.forEach(([first, second, base]) => {
  Deno.test(`the tags '${first}' and '${second}' give one service, with the operations of both`, () => {
    const { artifacts, manifest } = runFixture({
      document: toTagsDocument([first, second]),
      springEnrichment: {
        _generator: { basePackage: 'com.example.spring', emitServiceImplementations: true }
      }
    })

    assertEquals(manifest.parseIssues.filter(({ type }) => type === 'RUN_FAILED'), [])

    const folder = 'server/src/main/kotlin/com/example/spring'

    assertEquals(Object.keys(artifacts).sort(), [
      `${folder}/ApiError.generated.kt`,
      `${folder}/Default${base}Service.generated.kt`,
      `${folder}/${base}Api.generated.kt`
    ].sort())

    const api = artifacts[`${folder}/${base}Api.generated.kt`]

    assertStringIncludes(api, `interface ${base}Service {\nfun getP0()\n\nfun getP1()\n}`)
    assertEquals(api.match(/^class /gm)?.length, 1)
  })
})

// The trap: the class got the counter, and the handler wrote the name of the
// model of the document, which has no such constructor.
Deno.test('a model named ApiError: the error class has a counter, and the handler names that class', () => {
  const { artifacts, manifest } = toArtifacts({
    traceId: 'gen-kotlin-spring-api-error',
    spanId: 'fixture',
    startAt: Date.now(),
    document: {
      type: 'oas',
      value: {
        ...toTagsDocument(['pets']),
        components: { schemas: { ApiError: { type: 'object', properties: { code: { type: 'string' } } } } }
      }
    },
    settings: {
      basePath: './server/src/main/kotlin',
      enrichments: {
        '@skmtc/gen-kotlin-spring': { _generator: { basePackage: 'com.example.api' } },
        // The models are in the package of the services.
        '@skmtc/gen-kotlin-jackson': { _generator: { basePackage: 'com.example.api' } }
      }
    },
    stackTrail: new StackTrail([]),
    silent: true,
    toGeneratorConfigMap: () => ({
      // @ts-expect-error - entry vs the generic config map (the known variance gap)
      '@skmtc/gen-kotlin-spring': springEntry,
      // @ts-expect-error - entry vs the generic config map (the known variance gap)
      '@skmtc/gen-kotlin-jackson': kotlinJacksonEntry
    })
  })

  assertNoResultErrors(manifest)

  const output = Object.values(artifacts).join('\n')

  assertStringIncludes(output, 'data class ApiError(\n    val code: String? = null\n)')
  assertStringIncludes(output, 'data class ApiError2(\n    val status: Int,')
  assertStringIncludes(
    output,
    'ResponseEntity<ApiError2> = ResponseEntity.status(exception.statusCode).body(ApiError2(exception.statusCode.value(), exception.reason))'
  )
  assertStringIncludes(output, 'to ApiError2 bodies.')
})

Deno.test('a tag that the run leaves out changes no name of the tag that shares its service', () => {
  const { artifacts, manifest } = runFixture({
    document: toTagsDocument(['PETS store', 'PETSStore']),
    skip: { '/p0': { get: [] } }
  })

  assertEquals(manifest.parseIssues, [])

  assertStringIncludes(
    artifacts['server/src/main/kotlin/com/example/spring/PETSStoreApi.generated.kt'],
    'interface PETSStoreService {\nfun getP1()\n}'
  )
})
