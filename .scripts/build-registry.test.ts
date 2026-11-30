import { assertEquals, assertThrows } from '@std/assert'
import { toItem, toPackageKey } from './build-registry.ts'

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
  }
}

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
