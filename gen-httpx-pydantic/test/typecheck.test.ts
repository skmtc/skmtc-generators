/**
 * The ground-truth gate: import each generated module first, with each
 * warning as an error, call the pet store SDK against a fake server, and
 * run pyright on each package. A pinned string is just as happy to pin
 * Python that a type checker refuses or that fails when its module loads.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and a Python environment (see
 * `test-support/python-requirements.txt`).
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { cakeShopMainDocument, checkPython } from '@skmtc/test-support'
import { edge } from '@skmtc/test-support/documents/edge.httpx-pydantic'
import { enums } from '@skmtc/test-support/documents/enums.httpx-pydantic'
import { names } from '@skmtc/test-support/documents/names.httpx-pydantic'
import { generate } from './generate.ts'
import { petstore } from '@skmtc/test-support/documents/petstore'
import { responses } from '@skmtc/test-support/documents/responses.httpx-pydantic'

const baseFiles = [
  new URL('../base-files/', import.meta.url),
  new URL('../../gen-pydantic/base-files/', import.meta.url),
]

// The trap: pyright accepted each generated module while it refused
// `NewPet(owner_name=...)` (#191). `sdk_check.py` makes a model, so pyright
// has to read it too.
Deno.test({
  name: 'typecheck - the pet store SDK answers as the document says, and pyright accepts it and its caller',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(petstore)

    // Also fails when a module that `sdk_check.py` does not need is missing.
    assertEquals(Object.keys(artifacts).length, 8)

    assertEquals(
      await checkPython({
        name: 'petstore',
        artifacts,
        baseFiles,
        script: new URL('./sdk_check.py', import.meta.url),
      }),
      [],
    )
  },
})

Deno.test({
  name: 'typecheck - each request of the pet store SDK has its own host, headers and login',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    assertEquals(
      await checkPython({
        name: 'petstore',
        artifacts: generate(petstore).artifacts,
        baseFiles,
        script: new URL('./request_check.py', import.meta.url),
      }),
      [],
    )
  },
})

// pyright reads `response_check.py` too. It has one line that uses a
// `Pet | None` result with no check, and pyright must refuse that line.
Deno.test({
  name: 'typecheck - a method returns None only for a status that the document gives no body, and pyright sees it',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(responses)

    assertEquals(Object.keys(artifacts).toSorted(), [
      'client.py',
      'resources/things.py',
      'types/pet.py',
    ])

    assertEquals(
      await checkPython({
        name: 'responses',
        artifacts,
        baseFiles,
        script: new URL('./response_check.py', import.meta.url),
      }),
      [],
    )
  },
})

// What the README says under "Changed in 0.3.0": the faults stay until the
// base files are copied again, and pyright names the one call that fails.
Deno.test({
  name: 'typecheck - with the base client of 0.2.0, the wrong host stays and a method with has_body fails',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const failures = await checkPython({
      name: 'responses',
      artifacts: generate(responses).artifacts,
      // The later folder wins: its `_base_client.py` replaces the new one.
      baseFiles: [...baseFiles, new URL('./base-files-0.2.0/', import.meta.url)],
      script: new URL('./old_base_check.py', import.meta.url),
    })

    assertEquals(failures.length, 1, failures.join('\n'))
    assertStringIncludes(failures[0], 'pyright on')
    assertStringIncludes(failures[0], 'No parameter named "has_body"')
  },
})

Deno.test({
  name: 'typecheck - each module of the edge SDK imports first, and pyright accepts the package',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(edge)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).toSorted(), [
      'client.py',
      'resources/files.py',
      'resources/request_.py',
      // The parser makes the multipart body a component. The SDK writes no
      // method for it, and the model generator writes its model.
      'types/create_api_files_body.py',
    ])

    assertEquals(await checkPython({ name: 'edge', artifacts, baseFiles }), [])
  },
})

// The SDK writes the types of gen-pydantic, so a boolean or integer enum
// is in a parameter, a body and a response. pyright reads the response
// `cast_to=GetApiFlagsResponse | None` too, an alias of
// `ExactInt[Literal[0, 1, None]] | None`.
Deno.test({
  name: 'typecheck - the SDK sends boolean and integer enums as they are, and refuses a response outside an enum',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(enums)

    assertEquals(Object.keys(artifacts).toSorted(), [
      'client.py',
      'resources/accounts.py',
      'types/account.py',
      'types/account_properties_count.py',
      'types/account_properties_count_one_of0.py',
      'types/account_properties_flag.py',
      'types/account_properties_level.py',
      'types/account_properties_total.py',
      'types/account_properties_total_one_of0.py',
      'types/create_api_accounts_level_level_param.py',
      'types/create_api_accounts_level_page_param.py',
      'types/get_api_flags_response.py',
    ])

    assertEquals(
      await checkPython({
        name: 'enums',
        artifacts,
        baseFiles,
        script: new URL('./enum_sdk_check.py', import.meta.url),
      }),
      [],
    )
  },
})

// A Python name can be the name on the wire of another parameter, or the
// key of another field. `names_sdk_check.py` checks each request and what
// a response key fills.
Deno.test({
  name: 'typecheck - a parameter and a response key go to the one that has that name on the wire',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(names)

    assertEquals(Object.keys(artifacts).toSorted(), [
      'client.py',
      'resources/things.py',
      'types/thing.py',
    ])

    assertEquals(
      await checkPython({
        name: 'names',
        artifacts,
        baseFiles,
        script: new URL('./names_sdk_check.py', import.meta.url),
      }),
      [],
    )
  },
})

// The output in `cake-shop/` is this run's output (`cakeShop.test.ts`), so the
// code that the README shows passes the same check.
Deno.test({
  name: 'typecheck - each module of the output for Cake Shop Main imports, and pyright accepts the package',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(cakeShopMainDocument)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 34)

    assertEquals(await checkPython({ name: 'cake_shop', artifacts, baseFiles }), [])
  },
})

Deno.test({
  name: 'typecheck - two tags that give one resource class compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'Tags', version: '1.0.0' },
      paths: {
        '/a': { get: { tags: ['OAuth2'], responses: { '204': { description: 'done' } } } },
        '/b': { get: { tags: ['OAuth 2'], responses: { '204': { description: 'done' } } } },
      },
    })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'client.py',
      'resources/o_auth2.py',
    ])

    assertEquals(await checkPython({ name: 'tags', artifacts, baseFiles }), [])
  },
})

Deno.test({
  name: 'typecheck - two tags that give one module, with two paths that give one name, compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const toResponse = (property: string, type: string) => ({
      description: 'ok',
      content: {
        'application/json': {
          schema: { type: 'object', required: [property], properties: { [property]: { type } } },
        },
      },
    })

    const toGet = (tag: string, property: string, type: string, parameters: unknown[]) => ({
      get: { tags: [tag], parameters, responses: { '200': toResponse(property, type) } },
    })

    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'Tags', version: '1.0.0' },
      paths: {
        '/a/{id}': toGet('APIKey', 'alpha', 'string', [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ]),
        '/a/id': toGet('ApiKey', 'beta', 'integer', []),
      },
    })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'client.py',
      'resources/api_key.py',
      'types/get_api_a_id_response.py',
      'types/get_api_a_id_response2.py',
    ])

    assertEquals(await checkPython({ name: 'tags', artifacts, baseFiles }), [])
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
        '/a': { get: { tags: ['v 1'], responses: { '204': { description: 'done' } } } },
        '/b': { get: { tags: ['v1'], responses: { '204': { description: 'done' } } } },
      },
    }, { '/a': { get: [] } })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'client.py',
      'resources/v1.py',
    ])

    assertEquals(await checkPython({ name: 'tags', artifacts, baseFiles }), [])
  },
})
