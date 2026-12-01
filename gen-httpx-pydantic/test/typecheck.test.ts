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
import { generate } from './generate.ts'
import { petstore } from './petstore.ts'
import { strict } from './strict.ts'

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

/** Runs a script of this folder with the SDK of the strict document. */
const checkStrict = (script: string, base = baseFiles) => {
  const { artifacts } = generate(strict)

  assertEquals(Object.keys(artifacts).toSorted(), [
    'client.py',
    'resources/answers.py',
    'resources/items.py',
    'types/item.py',
  ])

  return checkPython({
    name: 'strict',
    artifacts,
    baseFiles: base,
    script: new URL(script, import.meta.url),
  })
}

/** The rule of each pyright error, when pyright is the only check that failed. */
const toPyrightRules = (failures: string[]): string[] => {
  assertEquals(failures.length, 1)
  assertEquals(failures[0].startsWith('pyright on '), true, failures[0])

  return failures[0].split('\n')
    .filter((line) => line.includes(' - error: '))
    .map((line) => line.replace(/^.* - error: /, ''))
}

Deno.test({
  name: 'typecheck - each request has the host, the headers and the login of its own SDK client',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    assertEquals(await checkStrict('./request_check.py'), [])
  },
})

Deno.test({
  name: 'typecheck - the cookies, subclass, hooks and auth of an httpx client work, and their errors stay as they are',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    assertEquals(await checkStrict('./http_client_check.py'), [])
  },
})

Deno.test({
  name: 'typecheck - only a success returns a value, and None only for a status with no body',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    assertEquals(await checkStrict('./response_check.py'), [])
  },
})

Deno.test({
  name: 'typecheck - pyright refuses code that does not check a result for None',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    // One error for the blocking client, and one for the `asyncio` client.
    assertEquals(toPyrightRules(await checkStrict('./unchecked_none.py')), [
      '"id" is not a known attribute of "None" (reportOptionalMemberAccess)',
      '"id" is not a known attribute of "None" (reportOptionalMemberAccess)',
    ])
  },
})

// The README says this to a user who generates again and does not copy
// `base-files/`. `base-files-0.2.0/` has the file that 0.2.0 published.
Deno.test({
  name: 'typecheck - with the base client of 0.2.0, the new output keeps the fault, and has_body fails',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const failures = await checkStrict('./old_base_check.py', [
      ...baseFiles,
      new URL('./base-files-0.2.0/', import.meta.url),
    ])

    // Six methods can return a value or `None`, each in both classes.
    assertEquals(
      toPyrightRules(failures),
      Array(12).fill('No parameter named "has_body" (reportCallIssue)'),
    )
  },
})
