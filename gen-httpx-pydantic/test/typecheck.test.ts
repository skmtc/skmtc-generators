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
import { assertEquals } from '@std/assert'
import { checkPython } from '@skmtc/test-support'
import { edge } from './edge.ts'
import { enums } from './enums.ts'
import { generate } from './generate.ts'
import { petstore } from './petstore.ts'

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

    // Four models, the client, and a module for each of the eleven tags.
    assertEquals(Object.keys(artifacts).length, 16)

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
