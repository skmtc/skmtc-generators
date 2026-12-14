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
  cakeShopMainDocument,
  checkPython,
  cycleDocument,
  cycleEdgeDocument,
  emptyEnumDocument,
  intersectionDocument,
  scalarEnumDocument,
  scalarEnumDocument31,
  stringFormatDocument,
  unionDocument,
} from '@skmtc/test-support'
import pydanticEntry from '../mod.ts'
import { edgeFixture, fixture } from '@skmtc/test-support/documents/fixtures.pydantic'
import { generate } from './generate.ts'
import { names } from '@skmtc/test-support/documents/names.pydantic'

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
  { name: 'scalarEnumDocument', document: scalarEnumDocument },
  { name: 'scalarEnumDocument31', document: scalarEnumDocument31 },
  { name: 'intersectionDocument', document: intersectionDocument },
]

for (const { name, document } of documents) {
  Deno.test({
    name: `typecheck - each module of ${name} imports first, and pyright accepts the package`,
    ignore: Deno.env.get('TYPECHECK') !== '1',
    fn: async () => {
      const { artifacts, manifest } = generate(pydanticEntry, document)

      // A model that fails renders no module, and nothing then fails the
      // check. The parser adds a component for each inline schema, so the
      // run is read for errors and the modules are not counted.
      assertEquals(JSON.stringify(manifest.results).includes('error'), false)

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

// `enum_check.py` gives each model valid and invalid values, and pyright
// reads it: a type checker must see the `Literal` behind each alias.
Deno.test({
  name: 'typecheck - a boolean or integer enum takes only its own values, of its own type, also in a union',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    assertEquals(
      await checkPython({
        name: 'models',
        artifacts: generate(pydanticEntry, scalarEnumDocument).artifacts,
        baseFiles: [new URL('../base-files/', import.meta.url)],
        script: new URL('./enum_check.py', import.meta.url),
      }),
      [],
    )
  },
})

// What the README says under "Changed in 0.3.0": with the `_models.py` of
// 0.2.0, a module with such an enum fails when it is imported. It never
// loads with a weaker check.
Deno.test({
  name: 'typecheck - with the _models.py of 0.2.0, each module with a boolean or integer enum fails at import',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const failures = await checkPython({
      name: 'models',
      artifacts: generate(pydanticEntry, scalarEnumDocument).artifacts,
      // The later folder wins: its `_models.py` replaces the new one.
      baseFiles: [
        new URL('../base-files/', import.meta.url),
        new URL('./base-files-0.2.0/', import.meta.url),
      ],
    })

    const failed = failures
      .map((failure) => /^importing models\.types\.(\w+) first failed:[^]*cannot import name 'Exact(Bool|Int)'/.exec(failure)?.[1])
      .filter((name) => name !== undefined)

    // `party` imports `customer` and `gone`. A module with a plain type still loads.
    assertEquals(failed, [
      'account',
      'account_properties_count',
      'account_properties_count_one_of0',
      'account_properties_flag',
      'account_properties_levels_items',
      'customer',
      'deleted',
      'gone',
      'kept',
      'level',
      'nullable_deleted',
      'nullable_level',
      'offset',
      'party',
      'safe_edge',
      'single',
      'untyped',
    ])

    // The one other failure is pyright's, for the same missing names.
    assertEquals(failures.length, failed.length + 1)
    assertEquals(failures.at(-1)?.includes('"ExactBool" is unknown import symbol'), true)
  },
})

// `names_check.py` reads wire JSON into each model, and writes it again.
// pyright reads its constructor calls, which use the Python names.
Deno.test({
  name: 'typecheck - a field whose name is the key of another field gets its own value, in either order',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(pydanticEntry, names)

    assertEquals(Object.keys(artifacts).length, Object.keys(names.components.schemas).length)

    assertEquals(
      await checkPython({
        name: 'models',
        artifacts,
        baseFiles: [new URL('../base-files/', import.meta.url)],
        script: new URL('./names_check.py', import.meta.url),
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
    const { artifacts } = generate(pydanticEntry, cakeShopMainDocument)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 30)

    assertEquals(await checkPython({ name: 'models', artifacts, baseFiles: [new URL('../base-files/', import.meta.url)] }), [])
  },
})
