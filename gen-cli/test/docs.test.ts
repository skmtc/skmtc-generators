/**
 * The `docs` setting (spec §5.11): the index of the docs pages, the `docs`
 * child of the program, and the docs line in the help of each command.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { cakeShopMainDocument } from '@skmtc/test-support'
import { toDocsPageKey } from '../src/base.ts'
import { toDocumentObject, toResultTypes } from './support.ts'
import { run } from './run.ts'

const docsFile = 'src/cli/docs.generated.ts'
const programFile = 'src/cli/index.generated.ts'

const plain = run({ document: cakeShopMainDocument })
const withDocs = run({
  document: cakeShopMainDocument,
  enrichments: { _generator: { docs: { api: 'acme/cake-shop', revision: 'cd5e8999815d' } } },
})

Deno.test('with no docs setting, the output has no docs command', () => {
  assertEquals(Object.keys(plain.artifacts).includes(docsFile), false)
  assertEquals(plain.artifacts[programFile].includes('docs'), false)
  assertEquals(plain.artifacts['src/cli/cakes/create.generated.ts'].includes('Docs:'), false)
})

Deno.test('the docs setting adds one file, and changes only the help of the program and of each command', () => {
  assertEquals(toResultTypes(withDocs.manifest.results).includes('error'), false)

  const added = Object.keys(withDocs.artifacts).filter((path) => !(path in plain.artifacts))

  assertEquals(added, [docsFile])

  // The trap: the docs line must be the only difference in a command, so its request is the same.
  const command = 'src/cli/cakes/create.generated.ts'
  const line = `.addHelpText('after', 'Docs: cake-shop docs cakes create')`

  assertStringIncludes(withDocs.artifacts[command], `${line}\n  `)
  assertEquals(withDocs.artifacts[command].replace(`${line}\n  `, ''), plain.artifacts[command])

  // A file that is not of the CLI does not change.
  const others = Object.keys(plain.artifacts).filter((path) => !path.startsWith('src/cli/'))

  assertEquals(others.filter((path) => withDocs.artifacts[path] !== plain.artifacts[path]), [])
})

Deno.test('the index of the docs pages has one page for each command, with its operation and the key of its page', () => {
  const index = withDocs.artifacts[docsFile]
  const commands = Object.keys(withDocs.artifacts).filter((path) =>
    path.startsWith('src/cli/') && !path.endsWith('index.generated.ts') && path !== docsFile
  )

  assertEquals(index.split('.addPage(').length - 1, commands.length)
  assertStringIncludes(index, `import {DocsProgram} from '@/cli/lib/docs.ts'`)
  assertStringIncludes(
    index,
    `new DocsProgram({
  bin: 'cake-shop',
  api: 'acme/cake-shop',
  revision: 'cd5e8999815d',
  envPrefix: 'CAKE_SHOP',
})`,
  )
  assertStringIncludes(
    index,
    `.addPage({
    command: 'cakes get',
    method: 'GET',
    path: '/cakes/{cakeId}',
    page: 'cakes/:cakeId/get',
    summary: 'Get a cake.',
    hidden: false,
    load: async () => (await import('@/cli/cakes/get.generated.ts')).cakesGetCommand,
  })`,
  )
  // The index loads a command on demand, so its file imports none.
  assertEquals(index.includes(`from '@/cli/cakes/`), false)
})

Deno.test('with no revision setting, the index names no revision', () => {
  const latest = run({
    document: cakeShopMainDocument,
    enrichments: { _generator: { docs: { api: 'acme/cake-shop' } } },
  })

  assertEquals(latest.artifacts[docsFile].includes('revision'), false)
  assertStringIncludes(latest.artifacts[docsFile], `api: 'acme/cake-shop',\n  \n  envPrefix`)
})

Deno.test('the program has the docs command as a lazy child, and a line about it in its help', () => {
  const program = withDocs.artifacts[programFile]

  assertStringIncludes(
    program,
    `.addLazyChild({ name: 'docs', summary: 'Read the docs of the API', hidden: false, load: async () => (await import('@/cli/docs.generated.ts')).docsCommand })`,
  )
  assertStringIncludes(program, `.addHelpText('after', 'To read the docs of a command, run: cake-shop docs <command>')`)
})

Deno.test('a hidden command has a page, and the page says that it is hidden', () => {
  const hidden = run({
    document: cakeShopMainDocument,
    enrichments: {
      _generator: { docs: { api: 'acme/cake-shop' } },
      '/categories': { get: { main: { hidden: true } } },
    },
  })

  assertStringIncludes(
    hidden.artifacts[docsFile],
    `page: 'categories/get',\n    summary: 'List the categories.',\n    hidden: true,`,
  )
})

Deno.test('an api setting that is not an account and an API fails the run', () => {
  const bad = run({ document: cakeShopMainDocument, enrichments: { _generator: { docs: { api: 'cake-shop' } } } })

  assertEquals(toResultTypes(bad.manifest.results).includes('error'), true)
})

Deno.test('with the docs setting, a group of the API named docs fails the run and the error says how to rename it', () => {
  const ok = { '200': { description: 'OK' } }
  const document = toDocumentObject({
    openapi: '3.0.3',
    info: { title: 'clash', version: '1' },
    paths: {
      '/docs/{id}': {
        get: { parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: ok },
      },
    },
  }, 'clash')

  // Without the setting, `docs` is a group like any other.
  assertEquals(toResultTypes(run({ document }).manifest.results).includes('error'), false)

  const clash = run({ document, enrichments: { _generator: { docs: { api: 'acme/clash' } } } })

  const errors = clash.logs.filter(({ level }) => level === 'ERROR').map(({ error, message }) =>
    error?.message ?? message
  )

  assertEquals(clash.artifacts, {})
  assertStringIncludes(errors.join('\n'), `'docs' is already a command or group here. Rename one of the two`)
})

Deno.test('the docs line of a command that a child of docs hides has the command after two dashes', () => {
  const ok = { '200': { description: 'OK' } }
  const document = toDocumentObject({
    openapi: '3.0.3',
    info: { title: 'finder', version: '1' },
    paths: { '/search': { get: { responses: ok } }, '/searches': { get: { responses: ok } } },
  }, 'finder')
  const { artifacts } = run({ document, enrichments: { _generator: { docs: { api: 'acme/finder' } } } })
  const lines = Object.values(artifacts).flatMap((file) => file.match(/'Docs: [^']+'/g) ?? [])

  // The trap: `searches` only starts with the name of the child.
  assertEquals(lines.toSorted(), ["'Docs: finder docs -- search list'", "'Docs: finder docs searches list'"])
})

Deno.test('the key of a page is the key that skmtc.dev gives the operation', () => {
  // The cases of `toOperationPathKey` in skmtc-hub `packages/web-routes/src/index.test.ts`.
  const cases: [string, string, string][] = [
    ['get', '/repos/{owner}/{repo}/issues', 'repos/:owner/:repo/issues/get'],
    ['DELETE', '/pets/{id}', 'pets/:id/delete'],
    ['get', '/', 'get'],
    ['get', '/users/id', 'users/id/get'],
    ['post', '/v1/{+parent}/customModules:simulate', 'v1/:parent/customModules:simulate/post'],
    ['post', '/v1/{name=projects/*}:cancel', 'v1/:name:cancel/post'],
    ['get', '/files/{name}.json', 'files/:name.json/get'],
    ['get', '/pets/', 'pets/get'],
    ['get', '/a/{}/b', 'a/:param/b/get'],
  ]

  assertEquals(cases.map(([method, path]) => toDocsPageKey({ method, path })), cases.map(([, , key]) => key))
})
