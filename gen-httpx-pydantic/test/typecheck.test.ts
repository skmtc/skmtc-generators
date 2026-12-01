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
import { assertEquals, assertMatch, assertStringIncludes } from '@std/assert'
import { checkPython } from '@skmtc/test-support'
import { edge } from './edge.ts'
import { enums } from './enums.ts'
import { generate } from './generate.ts'
import { nullable } from './nullable.ts'
import { petstore } from './petstore.ts'
import { responses } from './responses.ts'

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
    assertEquals(Object.keys(artifacts).length, 6)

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
  name: 'typecheck - the SDK sends each boolean and integer enum, and refuses a response value that is not in one',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(enums)

    // Six models, the client, and a module for each of the thirteen tags.
    assertEquals(Object.keys(artifacts).length, 20)

    assertEquals(
      await checkPython({
        name: 'enums',
        artifacts,
        baseFiles,
        script: new URL('./enum_check.py', import.meta.url),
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

// The known limit of the type check (#212), in a document of its own so that
// the other tests still expect 0 errors. #212 changes this test.
Deno.test({
  name: 'typecheck - pyright refuses cast_to of an inline response that can be null, with an enum, and not with a $ref',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(nullable)

    // Two models, the client, and a module for each of the four tags.
    assertEquals(Object.keys(artifacts).length, 7)

    // One failure, pyright's: each module imports, and the script runs.
    const failures = await checkPython({
      name: 'nullable',
      artifacts,
      baseFiles,
      script: new URL('./nullable_check.py', import.meta.url),
    })

    assertEquals(failures.length, 1, failures.join('\n'))
    const [failure] = failures
    assertMatch(failure, /^pyright on /)
    assertMatch(failure, /^4 errors, 0 warnings/m)

    const errors = [...failure.matchAll(/resources\/(\w+)\.py:\d+:\d+ - error: (.*)/g)]
    assertEquals(errors.map(([, module]) => module), ['inline_flag', 'inline_flag', 'inline_zero', 'inline_zero'])

    for (const [, , message] of errors) {
      assertStringIncludes(message, 'Operator "|" not supported for types "Annotated" and "None"')
    }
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
    ])

    assertEquals(await checkPython({ name: 'edge', artifacts, baseFiles }), [])
  },
})
