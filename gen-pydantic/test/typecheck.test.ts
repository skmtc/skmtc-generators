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
  toEnumDocument,
  unionDocument,
} from '@skmtc/test-support'
import pydanticEntry from '../mod.ts'
import { edgeFixture, fixture } from './fixtures.ts'
import { generate } from './generate.ts'

// `intersectionDocument` is here with the default settings, where the parser
// merges each `allOf`. With `keepAllRefs` it stops the run by design: an
// `allOf` that keeps a reference has no Python form (see `mod.test.ts`).
const documents = [
  { name: 'the plain fixture', document: fixture },
  { name: 'the edge fixture', document: edgeFixture },
  { name: 'cycleDocument', document: cycleDocument },
  { name: 'cycleEdgeDocument', document: cycleEdgeDocument },
  { name: 'awkwardNamesDocument', document: awkwardNamesDocument },
  { name: 'unionDocument', document: unionDocument },
  { name: 'additionalPropertiesDocument', document: additionalPropertiesDocument },
  { name: 'stringFormatDocument', document: stringFormatDocument },
  { name: 'emptyEnumDocument', document: emptyEnumDocument },
  { name: 'intersectionDocument', document: intersectionDocument },
]

for (const openapi of ['3.0.3', '3.1.0', '3.2.0']) {
  Deno.test({
    name: `typecheck - pydantic accepts and refuses the values of each enum as the README says (OpenAPI ${openapi})`,
    ignore: Deno.env.get('TYPECHECK') !== '1',
    fn: async () => {
      const document = toEnumDocument(openapi)
      const { artifacts } = generate(pydanticEntry, document)

      assertEquals(Object.keys(artifacts).length, Object.keys(document.components.schemas).length)

      assertEquals(
        await checkPython({
          name: 'models',
          artifacts,
          baseFiles: [new URL('../base-files/', import.meta.url)],
          script: new URL('./enum_check.py', import.meta.url),
        }),
        [],
      )
    },
  })
}

for (const { name, document } of documents) {
  Deno.test({
    name: `typecheck - each module of ${name} imports first, and pyright accepts the package`,
    ignore: Deno.env.get('TYPECHECK') !== '1',
    fn: async () => {
      const { artifacts } = generate(pydanticEntry, document)

      // A model that fails renders no module, and nothing then fails the
      // check. Each schema has a module of its own.
      assertEquals(
        Object.keys(artifacts).length,
        Object.keys(document.components?.schemas ?? {}).length,
      )

      assertEquals(
        await checkPython({
          name: 'models',
          artifacts,
          baseFiles: [new URL('../base-files/', import.meta.url)],
        }),
        [],
      )
    },
  })
}
