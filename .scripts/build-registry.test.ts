import { assertEquals, assertThrows } from '@std/assert'
import { isLower, toItem, toPackageKey, toReleased } from './build-registry.ts'

Deno.test('isLower - compares versions by number, not as text', () => {
  // As text, 0.10.0 is lower than 0.9.0.
  assertEquals(isLower('0.9.0', '0.10.0'), true)
  assertEquals(isLower('0.10.0', '0.9.0'), false)
  assertEquals(isLower('0.6.10', '0.6.10'), false)
})

const fixture = {
  folder: 'gen-fixture',
  denoJson: {
    name: '@skmtc/gen-fixture',
    version: '0.2.8',
    exports: './mod.ts',
    imports: { '@skmtc/core': 'jsr:@skmtc/core@0.60.1' },
    tasks: { test: 'deno test' },
    publish: { exclude: ['test/'] },
    lint: { plugins: ['jsr:@skmtc/lint-plugin@0.1.0'] }
  },
  ownImports: {
    '@skmtc/core': 'jsr:@skmtc/core@0.60.1',
    '@skmtc/gen-zod': 'jsr:@skmtc/gen-zod@0.6.8'
  },
  rootImports: {
    'tiny-invariant': 'npm:tiny-invariant@^1.3.3',
    '@std/path': 'jsr:@std/path@^1.1.2'
  },
  modules: [
    { path: 'deno.json', imports: [] },
    { path: 'mod.ts', imports: ['./src/Query.ts'] },
    {
      path: 'src/Query.ts',
      imports: ['@skmtc/core', '@skmtc/gen-zod', 'tiny-invariant', '@std/path/join', '../deno.json']
    }
  ],
  contents: {
    'mod.ts': `export { Query } from './src/Query.ts'\n`,
    'src/Query.ts': 'export class Query {}\n',
    'README.md': '# gen-fixture\n'
  },
  generators: {
    '@skmtc/gen-fixture': { isPrivate: false },
    '@skmtc/gen-zod': { isPrivate: false }
  }
}

/** The fixture with one more import in `src/Query.ts`. */
const withImport = (specifier: string) => ({
  ...fixture,
  modules: [...fixture.modules, { path: 'src/More.ts', imports: [specifier] }],
  contents: { ...fixture.contents, 'src/More.ts': 'export {}\n' }
})

Deno.test('toItem - a subpath that is pinned by itself keeps its own key', () => {
  // Deno resolves the import from this entry, and no deno.json has `@std/fmt`.
  const item = toItem({
    ...withImport('@std/fmt/colors'),
    rootImports: { ...fixture.rootImports, '@std/fmt/colors': 'jsr:@std/fmt@^1.0.0/colors' }
  })

  assertEquals(item.meta.skmtc.imports['@std/fmt/colors'], 'jsr:@std/fmt@^1.0.0/colors')
})

Deno.test('toItem - a specifier with a scheme needs no pin', () => {
  // A builtin, or a package written inline with its version.
  const imports = (specifier: string) => toItem(withImport(specifier)).meta.skmtc.imports

  assertEquals(imports('node:path'), toItem(fixture).meta.skmtc.imports)
  assertEquals(imports('npm:zod@4.0.0'), toItem(fixture).meta.skmtc.imports)
})

Deno.test('toItem - a package of another scope whose name starts with gen- is a package', () => {
  const item = toItem({
    ...withImport('@acme/gen-utils'),
    rootImports: { ...fixture.rootImports, '@acme/gen-utils': 'npm:@acme/gen-utils@^1.0.0' }
  })

  assertEquals(item.meta.skmtc.imports['@acme/gen-utils'], 'npm:@acme/gen-utils@^1.0.0')
  assertEquals(item.registryDependencies, ['@skmtc/gen-zod@0.6.8'])
})

Deno.test('toItem - an import of a private generator stops the build', () => {
  // A private generator has no registry item for the dependency to name.
  assertThrows(
    () => toItem({ ...fixture, generators: { ...fixture.generators, '@skmtc/gen-zod': { isPrivate: true } } }),
    Error,
    '@skmtc/gen-fixture imports @skmtc/gen-zod, which is private and has no registry item.'
  )
})

Deno.test('toItem - the folder must have the name of the package', () => {
  // skmtc clone writes the item into ./<package>, and reads r/<package>@<version>.json.
  assertThrows(() => toItem({ ...fixture, folder: 'fixture' }), Error, 'The folder fixture holds @skmtc/gen-fixture')
})

Deno.test('toReleased - reads the list that release.ts writes', () => {
  assertEquals(
    toReleased({ text: '@skmtc/gen-typescript@0.2.38\n@skmtc/gen-zod@0.6.11\n' }),
    new Map([
      ['@skmtc/gen-typescript', '0.2.38'],
      ['@skmtc/gen-zod', '0.6.11']
    ])
  )
})

Deno.test('toPackageKey - a subpath belongs to its package', () => {
  assertEquals(toPackageKey('@std/path/join'), '@std/path')
  assertEquals(toPackageKey('effect/http'), 'effect')
  assertEquals(toPackageKey('valibot'), 'valibot')
})

Deno.test('toItem - a package that only the root deno.json pins is in the item', () => {
  const item = toItem(fixture)

  // gen-fixture's own deno.json names neither of the last two.
  assertEquals(item.meta.skmtc.imports, {
    '@skmtc/core': 'jsr:@skmtc/core@0.60.1',
    '@std/path': 'jsr:@std/path@^1.1.2',
    'tiny-invariant': 'npm:tiny-invariant@^1.3.3'
  })
  // shadcn's field takes npm packages only.
  assertEquals(item.dependencies, ['tiny-invariant@^1.3.3'])
})

Deno.test('toItem - an imported generator is a registry dependency at its pinned version', () => {
  const item = toItem(fixture)

  assertEquals(item.registryDependencies, ['@skmtc/gen-zod@0.6.8'])
  assertEquals('@skmtc/gen-zod' in item.meta.skmtc.imports, false)
})

Deno.test('toItem - the files are the ones mod.ts reaches, inside the generator folder', () => {
  const item = toItem(fixture)

  assertEquals(
    item.files.map(({ target }) => target),
    ['~/gen-fixture/deno.json', '~/gen-fixture/README.md', '~/gen-fixture/mod.ts', '~/gen-fixture/src/Query.ts']
  )
})

Deno.test('toItem - a file under base-files is in the item at its own path', () => {
  // The trap: no module imports these files, so `mod.ts` does not reach
  // them. A clone without them cannot run the generated code.
  const item = toItem({
    ...fixture,
    contents: {
      ...fixture.contents,
      'base-files/_client.py': 'class Client: ...\n',
      'base-files/auth/_token.py': 'TOKEN = None\n',
      // A file that is beside the source and that nothing names stays out.
      'notes/draft.md': '# draft\n'
    }
  })

  assertEquals(
    item.files.map(({ target }) => target),
    [
      '~/gen-fixture/deno.json',
      '~/gen-fixture/README.md',
      '~/gen-fixture/base-files/_client.py',
      '~/gen-fixture/base-files/auth/_token.py',
      '~/gen-fixture/mod.ts',
      '~/gen-fixture/src/Query.ts'
    ]
  )
  assertEquals(
    item.files.find(({ path }) => path === 'gen-fixture/base-files/auth/_token.py')?.content,
    'TOKEN = None\n'
  )
})

Deno.test('toItem - the deno.json keeps the name and the lint plugin, and has no imports', () => {
  const [denoJson] = toItem(fixture).files

  // The project's root deno.json holds every import of a clone.
  assertEquals(JSON.parse(denoJson.content), {
    name: '@skmtc/gen-fixture',
    version: '0.2.8',
    exports: './mod.ts',
    lint: { plugins: ['jsr:@skmtc/lint-plugin@0.1.0'] }
  })
})

Deno.test('toItem - an import that no deno.json pins stops the build', () => {
  assertThrows(
    () => toItem({ ...fixture, rootImports: {} }),
    Error,
    '@skmtc/gen-fixture imports @std/path, tiny-invariant, which no deno.json pins.'
  )
})

Deno.test('toItem - a generator imported by path has no version to depend on', () => {
  assertThrows(
    () => toItem({ ...fixture, ownImports: { ...fixture.ownImports, '@skmtc/gen-zod': '../gen-zod/mod.ts' } }),
    Error,
    'with no exact published version'
  )
})

Deno.test('toItem - a generator imported at a range has no one item to depend on', () => {
  // The clone reads r/<name>@<version>.json, and no file has a range in its name.
  assertThrows(
    () => toItem({ ...fixture, ownImports: { ...fixture.ownImports, '@skmtc/gen-zod': 'jsr:@skmtc/gen-zod@^0.6.8' } }),
    Error,
    'with no exact published version'
  )
})

Deno.test('toItem - a module with no contents stops the build', () => {
  assertThrows(
    () => toItem({ ...fixture, contents: { 'mod.ts': fixture.contents['mod.ts'] } }),
    Error,
    '@skmtc/gen-fixture has no contents for src/Query.ts.'
  )
})
