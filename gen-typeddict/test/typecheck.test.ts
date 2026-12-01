/**
 * The ground-truth gate: import each generated module first, with each
 * warning as an error, and run pyright on the package. A pinned string is
 * just as happy to pin Python that a type checker refuses or that fails
 * when its module loads.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and a Python environment (see
 * `test-support/python-requirements.txt`).
 */
import { assertEquals } from '@std/assert'
import {
  additionalPropertiesDocument,
  awkwardNamesDocument,
  checkPython,
  cycleDocument,
  cycleEdgeDocument,
  emptyEnumDocument,
  intersectionDocument,
  stringFormatDocument,
  unionDocument,
} from '@skmtc/test-support'
import typedDictEntry from '../mod.ts'
import { fixture } from './fixtures.ts'
import { generate } from './generate.ts'

// `intersectionDocument` is here with the default settings, where the parser
// merges each `allOf`. With `keepAllRefs` it stops the run by design: an
// `allOf` that keeps a reference has no Python form (see `mod.test.ts`).
const documents = [
  { name: 'cycleDocument', document: cycleDocument },
  { name: 'cycleEdgeDocument', document: cycleEdgeDocument },
  { name: 'awkwardNamesDocument', document: awkwardNamesDocument },
  { name: 'unionDocument', document: unionDocument },
  { name: 'additionalPropertiesDocument', document: additionalPropertiesDocument },
  { name: 'stringFormatDocument', document: stringFormatDocument },
  { name: 'emptyEnumDocument', document: emptyEnumDocument },
  { name: 'intersectionDocument', document: intersectionDocument },
]

// A `TypedDict` has no base file: the output imports from `typing` only.
const baseFiles: URL[] = []

// The trap: pyright accepts each generated module while it refuses the code
// that uses one (#191). `use_check.py` makes a value of each model and reads
// a key of it, so pyright has to read that too.
Deno.test({
  name: 'typecheck - each module of the plain fixture imports first, and pyright accepts the package and its user',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(typedDictEntry, fixture)

    // A model that fails renders no module, and nothing then fails the
    // check. Each schema has a module of its own.
    assertEquals(Object.keys(artifacts).length, Object.keys(fixture.components.schemas).length)

    assertEquals(
      await checkPython({
        name: 'models',
        artifacts,
        baseFiles,
        script: new URL('./use_check.py', import.meta.url),
      }),
      [],
    )
  },
})

for (const { name, document } of documents) {
  Deno.test({
    name: `typecheck - each module of ${name} imports first, and pyright accepts the package`,
    ignore: Deno.env.get('TYPECHECK') !== '1',
    fn: async () => {
      const { artifacts } = generate(typedDictEntry, document)

      assertEquals(
        Object.keys(artifacts).length,
        Object.keys(document.components?.schemas ?? {}).length,
      )

      assertEquals(await checkPython({ name: 'models', artifacts, baseFiles }), [])
    },
  })
}
