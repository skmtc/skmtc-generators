/**
 * End to end: the `docs` command (spec §5.11) reads its pages from a site,
 * which `<PREFIX>_DOCS_URL` names. Needs to spawn `deno`: `deno task test:e2e`.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { join } from '@std/path'
import { cakeShopMainDocument } from '@skmtc/test-support'
import { run } from '../run.ts'
import { assertNoResultErrors, toDocumentObject } from '../support.ts'
import { writeProject } from './project.ts'

const pinned = run({
  document: cakeShopMainDocument,
  enrichments: { _generator: { docs: { api: 'acme/cake-shop', revision: 'r1' } } },
})
const latest = run({ document: cakeShopMainDocument, enrichments: { _generator: { docs: { api: 'acme/cake-shop' } } } })

const pinnedProject = await writeProject(pinned.artifacts, 'gen-cli-docs-')
const latestProject = await writeProject(latest.artifacts, 'gen-cli-docs-latest-')

const page = `---
title: "Add a cake."
method: POST
path: "/cakes"
---

# Add a cake.

\`POST /cakes\`

## Request

- Base URL: \`https://eu.cakeshop.example/v1\`

## Request body

\`\`\`md
## Not a heading
\`\`\`

A fence on one line does not open a block: \`\`\`json\`\`\`

~~~md
## Not a heading in a tilde fence
\`\`\`
~~~

- \`\`\`sh
  ## Not a heading in a list item
  \`\`\`

A fence whose lines end in CRLF:\r
\`\`\`sh\r
## Not a heading after a CRLF\r
\`\`\`\r

## Response \`201\`

The cake that the shop added.
`

const overview = '# Cake Shop\n\nThe API of a cake shop.\n'

/** The path of each request, in the order the site got them. */
const requested: string[] = []

const pages: Record<string, string> = {
  '/acme/apis/cake-shop.md': overview,
  '/acme/apis/cake-shop/revisions/r1/docs/cakes/post.md': page,
  '/acme/apis/cake-shop/docs/cakes/post.md': page,
  '/acme/apis/tracker/docs/search/tags/get.md': '# Find a tag.\n',
}

/** The query string of each search, in the order the hub got them. */
const searches: string[] = []

/**
 * The answer of the hub's search to the query `create an issue`. Of its six
 * results, the CLI adds one: `GET /labels`, once.
 */
const hubResults = {
  items: [
    // Already a result: its summary is the query.
    { kind: 'operation', title: 'Create an issue.', method: 'post', path: '/issues' },
    // The hub has sent an operation with no method and no path.
    { kind: 'operation', title: 'Tracker API - realtime' },
    { kind: 'schema', title: 'Issue', schemaName: 'Issue' },
    { kind: 'operation', title: 'List the labels.', method: 'GET', path: '/labels' },
    // No command of the program has this operation.
    { kind: 'operation', title: 'Get the status.', method: 'GET', path: '/status' },
    { kind: 'operation', title: 'List the labels.', method: 'GET', path: '/labels' },
    // Its only command is hidden.
    { kind: 'operation', title: 'Create an issue.', method: 'POST', path: '/issues/secret' },
  ],
  pagination: {},
}

const server = Deno.serve({ hostname: '127.0.0.1', port: 0, onListen: () => {} }, (request) => {
  const url = new URL(request.url)

  if (url.pathname === '/v1/search/deep') {
    searches.push(url.search)

    return url.searchParams.get('q') === 'create an issue'
      ? Response.json(hubResults)
      : new Response('{"error":"unavailable"}', { status: 503 })
  }

  // The site can be under a path of its own, as `<PREFIX>_DOCS_URL` names it: here `/docs`.
  const prefix = url.pathname.startsWith('/docs/acme/') ? '/docs' : ''
  const pathname = url.pathname.slice(prefix.length)

  requested.push(pathname)

  // The site sends the page of an API that has a new name to its overview.
  if (pathname.endsWith('/docs/orders/post.md')) {
    return Response.redirect(new URL(`${prefix}/acme/apis/cake-shop.md`, request.url), 302)
  }

  // The site sends the page of an operation that moved to its new page.
  if (pathname.endsWith('/docs/categories/get.md')) {
    return Response.redirect(new URL('/acme/apis/cake-shop/docs/cakes/post.md', request.url), 301)
  }

  const body = pages[pathname]

  return body === undefined
    ? new Response(`No page at \`${pathname}\`.\n`, { status: 404, headers: { 'content-type': 'text/markdown' } })
    : new Response(body, { headers: { 'content-type': 'text/markdown' } })
})

const site = { CAKE_SHOP_DOCS_URL: `http://127.0.0.1:${server.addr.port}` }

/** The tests that use the site leave its listener open between them. */
const withServer = { sanitizeOps: false, sanitizeResources: false }

Deno.test('the CLI with the docs command type-checks', async () => {
  assertNoResultErrors(pinned.manifest)

  const check = await pinnedProject.deno(['check', '--quiet', 'bin.ts'])

  assertEquals(check.stderr, '')
  assertEquals(check.code, 0)
})

Deno.test({
  ...withServer,
  name: 'docs <command> prints the page of its revision, with the command above the first section',
  fn: async () => {
    const { code, stdout, stderr } = await pinnedProject.cli(['docs', 'cakes', 'create'], site)

    assertEquals(stderr, '')
    assertEquals(code, 0)
    assertEquals(requested.at(-1), '/acme/apis/cake-shop/revisions/r1/docs/cakes/post.md')
    assertStringIncludes(stdout, '# Add a cake.\n\n`POST /cakes`\n\n## Command\n\n    cake-shop cakes create [options]')
    assertStringIncludes(stdout, 'Options: `cake-shop cakes create --help`.')
    // The command section is above the sections of the site, and the page is whole.
    assertEquals(stdout.indexOf('## Command') < stdout.indexOf('## Request'), true)
    assertEquals(stdout.endsWith('The cake that the shop added.\n'), true)
  },
})

Deno.test({
  ...withServer,
  name: 'docs <METHOD> <path> prints the same page, and the method is in any case',
  fn: async () => {
    const byCommand = await pinnedProject.cli(['docs', 'cakes', 'create'], site)
    const byOperation = await pinnedProject.cli(['docs', 'post', '/cakes'], site)

    assertEquals(byOperation.code, 0)
    assertEquals(byOperation.stdout, byCommand.stdout)
  },
})

Deno.test({
  ...withServer,
  name: 'with no revision setting, docs reads the latest page',
  fn: async () => {
    const { code } = await latestProject.cli(['docs', 'cakes', 'create'], site)

    assertEquals(code, 0)
    assertEquals(requested.at(-1), '/acme/apis/cake-shop/docs/cakes/post.md')
  },
})

Deno.test({
  ...withServer,
  name: '--outline prints the headings, and a heading inside a code block is not one',
  fn: async () => {
    const { code, stdout } = await pinnedProject.cli(['docs', 'cakes', 'create', '--outline'], site)

    assertEquals(code, 0)
    assertEquals(
      stdout,
      // A heading has no backticks here, so that a shell takes it as it is.
      'Command\nRequest\nRequest body\nResponse 201\nRead one: cake-shop docs cakes create --section "<heading>"\n',
    )
  },
})

Deno.test({
  ...withServer,
  name: '--section prints one section, by the start of its heading in any case',
  fn: async () => {
    const { code, stdout } = await pinnedProject.cli(['docs', 'cakes', 'create', '--section', 'response'], site)

    assertEquals(code, 0)
    assertEquals(stdout, '## Response `201`\n\nThe cake that the shop added.\n')

    // The heading as the outline prints it, and as the page has it.
    const plain = await pinnedProject.cli(['docs', 'cakes', 'create', '--section', 'Response 201'], site)
    const ticked = await pinnedProject.cli(['docs', 'cakes', 'create', '--section', 'Response `201`'], site)

    assertEquals(plain.stdout, stdout)
    assertEquals(ticked.stdout, stdout)

    // The trap: `request` is the start of two headings. The first one wins.
    const request = await pinnedProject.cli(['docs', 'cakes', 'create', '--section', 'REQUEST'], site)

    assertEquals(request.stdout, '## Request\n\n- Base URL: `https://eu.cakeshop.example/v1`\n')
  },
})

Deno.test({
  ...withServer,
  name: '--section with no such heading exits 2 and lists the headings',
  fn: async () => {
    const { code, stdout, stderr } = await pinnedProject.cli(['docs', 'cakes', 'create', '--section', 'errors'], site)

    assertEquals(code, 2)
    assertEquals(stdout, '')
    assertStringIncludes(stderr, "The page has no section 'errors'.")
    assertStringIncludes(stderr, '  Request body\n')
  },
})

Deno.test('docs <group> lists the commands of the group with no request', async () => {
  const before = requested.length
  const { code, stdout } = await pinnedProject.cli(['docs', 'orders'], site)

  assertEquals(code, 0)
  assertEquals(requested.length, before)
  assertStringIncludes(stdout, 'POST /orders\n  cake-shop docs orders create\n')
  assertEquals(stdout.includes('cakes'), false)
})

Deno.test({
  ...withServer,
  name: 'docs with no target prints the overview of the API, with no command section',
  fn: async () => {
    const { code, stdout } = await pinnedProject.cli(['docs'], site)

    assertEquals(code, 0)
    assertEquals(requested.at(-1), '/acme/apis/cake-shop.md')
    assertEquals(stdout, overview)
  },
})

Deno.test({
  ...withServer,
  name: '--plain gives the output of a pipe, and bare docs --plain prints the overview',
  fn: async () => {
    // A test has no terminal, so each call here is a pipe. The page is the markdown of the site, byte for byte.
    const piped = await pinnedProject.cli(['docs', 'cakes', 'create'], site)
    const plain = await pinnedProject.cli(['docs', 'cakes', 'create', '--plain'], site)
    // The one change to a line: the page of the site has lines that end in CRLF, and the command prints LF.
    const [head, rest] = page.trimEnd().replaceAll('\r\n', '\n').split('## Request\n')

    assertEquals(plain.stdout, piped.stdout)
    assertEquals(piped.stdout.startsWith(head), true)
    assertEquals(piped.stdout.endsWith(`## Request\n${rest}\n`), true)
    // No terminal code reaches a pipe.
    assertEquals(piped.stdout.includes('\x1b'), false)

    const bare = await pinnedProject.cli(['docs', '--plain'], site)

    assertEquals(bare.stdout, overview)
  },
})

Deno.test('a target that is no command, group or operation exits 2 and names a near command', async () => {
  const { code, stderr } = await pinnedProject.cli(['docs', 'cakes', 'bake'], site)

  assertEquals(code, 2)
  assertStringIncludes(stderr, "'cakes bake' is not a command, a group, or a method and a path of this program.")
  assertStringIncludes(stderr, 'Did you mean: cake-shop docs cakes ')
})

Deno.test({
  ...withServer,
  name: 'a page that the site does not have exits 1 with the answer of the site on stderr',
  fn: async () => {
    const { code, stdout, stderr } = await pinnedProject.cli(['docs', 'cakes', 'list'], site)

    assertEquals(code, 1)
    assertEquals(stdout, '')
    assertStringIncludes(stderr, 'No page at `/acme/apis/cake-shop/revisions/r1/docs/cakes/get.md`.')
  },
})

Deno.test({
  ...withServer,
  name: 'a page that the site sends to another address exits 1: it is not the page of the command',
  fn: async () => {
    const { code, stdout, stderr } = await pinnedProject.cli(['docs', 'orders', 'create'], site)

    assertEquals(code, 1)
    assertEquals(stdout, '')
    assertStringIncludes(stderr, 'is not there. The site sent ')

    // The trap: `/docs` in the path of the site itself is not the `/docs/` of a docs page.
    const under = await pinnedProject.cli(['docs', 'orders', 'create'], {
      CAKE_SHOP_DOCS_URL: `${site.CAKE_SHOP_DOCS_URL}/docs`,
    })

    assertEquals(under.code, 1)
    assertEquals(under.stdout, '')

    // The trap: a page that moved to another docs page is the page of the command, and it prints.
    const moved = await pinnedProject.cli(['docs', 'categories', 'list'], site)

    assertEquals(moved.code, 0)
    assertStringIncludes(moved.stdout, '# Add a cake.')
  },
})

Deno.test({
  ...withServer,
  name:
    'a command whose group has the name of a method is read as a command, and a hidden command does not give the page of an operation',
  fn: async () => {
    const ok = { '200': { description: 'OK' } }
    const generated = run({
      document: toDocumentObject({
        openapi: '3.0.3',
        info: { title: 'Cake Shop', version: '1' },
        paths: { '/options': { get: { summary: 'List the options.', responses: ok } } },
      }, 'options'),
      enrichments: {
        _generator: { docs: { api: 'acme/cake-shop' } },
        // One operation, two commands: the first one is hidden.
        '/options': { get: { main: { name: 'all', hidden: true }, shown: { name: 'list' } } },
      },
    })

    assertNoResultErrors(generated.manifest)

    const { cli } = await writeProject(generated.artifacts, 'gen-cli-docs-options-')
    const byCommand = await cli(['docs', 'options', 'list'], site)

    // The trap: `options` is a method, and `docs options list` was read as the method OPTIONS and the path `list`.
    assertEquals(byCommand.code, 1)
    assertEquals(requested.at(-1), '/acme/apis/cake-shop/docs/options/get.md')

    const group = await cli(['docs', 'options'], site)

    assertEquals(group.stdout, 'List the options.  GET /options\n  cake-shop docs options list\n')
  },
})

Deno.test('a site that does not answer exits 3', async () => {
  const { code, stderr } = await pinnedProject.cli(['docs', 'cakes', 'create'], {
    CAKE_SHOP_DOCS_URL: 'http://127.0.0.1:9',
  })

  assertEquals(code, 3)
  assertStringIncludes(
    stderr,
    'No response from http://127.0.0.1:9/acme/apis/cake-shop/revisions/r1/docs/cakes/post.md',
  )
})

Deno.test('each command names its docs command in its help, and the program names the docs command', async () => {
  const command = await pinnedProject.cli(['cakes', 'create', '--help'])
  const program = await pinnedProject.cli(['--help'])

  assertStringIncludes(command.stdout, 'Runs: POST /cakes\nDocs: cake-shop docs cakes create\n')
  assertStringIncludes(program.stdout, 'To read the docs of a command, run: cake-shop docs <command>')
  assertStringIncludes(program.stdout, 'docs ')
})

/**
 * `docs search` (spec R53 to R56) on a fixed list of members: a program that
 * adds each page itself, in the project of the generated CLI.
 */
const members = `import { Command } from 'commander'
import { DocsProgram } from '@/cli/lib/docs.ts'

const pages = [
  ['issues fields create', 'POST', '/issues/fields', 'Create an issue field.', false],
  ['issues create', 'POST', '/issues', 'Create an issue.', false],
  ['tickets create', 'POST', '/tickets', 'Create an issue', false],
  ['issues secret-create', 'POST', '/issues/secret', 'Create an issue.', true],
  ['labels list', 'GET', '/labels', 'All of them.', false],
  ['issues get', 'GET', '/issues/{issueId}', 'Get an issue.', false],
  ['search', 'GET', '/search', 'Find an issue by its text.', false],
  ['search tags', 'GET', '/search/tags', 'Find a tag.', false],
  ['help', 'GET', '/help', 'Get the help pages.', false],
] as const

const program = new DocsProgram({ bin: 'tracker', api: 'acme/tracker', envPrefix: 'TRACKER' })

for (const [command, method, path, summary, hidden] of pages) {
  const page = path.slice(1).replace('{issueId}', ':issueId') + '/' + method.toLowerCase()

  program.addPage({ command, method, path, page, summary, hidden, load: () => Promise.resolve(new Command()) })
}

await program.parseAsync(Deno.args, { from: 'user' })
`

await Deno.writeTextFile(join(pinnedProject.project, 'tracker.ts'), members)

const hub = { TRACKER_DOCS_API_URL: site.CAKE_SHOP_DOCS_URL, TRACKER_DOCS_URL: site.CAKE_SHOP_DOCS_URL }

/** Runs `tracker docs` with `args`. */
const tracker = (args: string[], env: Record<string, string> = hub) =>
  pinnedProject.deno(['run', '--quiet', '--allow-read', '--allow-env', '--allow-net', 'tracker.ts', ...args], env)

Deno.test('search puts each summary that is the query first, then the summaries that have its words', async () => {
  const before = searches.length
  // The limit is the number of matches in the program, so the hub is not asked.
  const { code, stdout, stderr } = await tracker(['search', 'Create an issue', '--limit', '3'])

  assertEquals(stderr, '')
  assertEquals(code, 0)
  assertEquals(searches.length, before)
  assertEquals(
    stdout,
    [
      // Two members with one title, in the order of the index. A full stop and the letter case do not count.
      'Create an issue.  POST /issues\n  tracker docs issues create',
      'Create an issue  POST /tickets\n  tracker docs tickets create',
      // The trap: this one is first in the index, and it has each word of the query.
      'Create an issue field.  POST /issues/fields\n  tracker docs issues fields create',
      '',
    ].join('\n'),
  )
})

Deno.test('search matches a word of the command, puts a shorter summary first, and stops at the limit', async () => {
  // `labels` and `list` are words of the command only.
  const byCommand = await tracker(['search', 'list', 'labels', '--limit', '1'])

  assertEquals(byCommand.stdout, 'All of them.  GET /labels\n  tracker docs labels list\n')

  // Four summaries have the word `issue`. `issues` in a command is another word.
  const short = await tracker(['search', 'issue', '--limit', '2'])

  assertEquals(
    short.stdout,
    'Get an issue.  GET /issues/{issueId}\n  tracker docs issues get\nCreate an issue  POST /tickets\n  tracker docs tickets create\n',
  )
})

Deno.test({
  ...withServer,
  name:
    'search adds the results of the hub after its own, and leaves out a duplicate, a result with no method and a hidden command',
  fn: async () => {
    const { code, stdout, stderr } = await tracker(['search', 'create an issue'])

    assertEquals(stderr, '')
    assertEquals(code, 0)
    assertEquals(searches.at(-1), '?q=create+an+issue&api=acme%2Ftracker&limit=10')
    assertEquals(stdout.split('\n').filter((line) => line.startsWith('  ')), [
      '  tracker docs issues create',
      '  tracker docs tickets create',
      '  tracker docs issues fields create',
      '  tracker docs labels list',
    ])
  },
})

Deno.test({
  ...withServer,
  name: 'search --json prints one array with six keys for each result',
  fn: async () => {
    const { code, stdout } = await tracker(['search', 'get an issue', '--json', '--limit', '1'])
    const results: unknown = JSON.parse(stdout)

    assertEquals(code, 0)
    // In a pipe the array is on one line.
    assertEquals(stdout.trimEnd().includes('\n'), false)
    assertEquals(results, [{
      command: 'issues get',
      method: 'GET',
      path: '/issues/{issueId}',
      summary: 'Get an issue.',
      docs: 'tracker docs issues get',
      url: `${site.CAKE_SHOP_DOCS_URL}/acme/apis/tracker/docs/issues/:issueId/get.md`,
    }])
  },
})

Deno.test({
  ...withServer,
  name: 'a hub that fails or does not answer gives the results of the program, one line on stderr and exit 0',
  fn: async () => {
    // The hub answers 503 to this query.
    const failed = await tracker(['search', 'labels'])

    assertEquals(failed.code, 0)
    assertEquals(failed.stdout, 'All of them.  GET /labels\n  tracker docs labels list\n')
    assertStringIncludes(failed.stderr, 'No results from the search of http://127.0.0.1:')
    assertStringIncludes(failed.stderr, 'status 503')
    assertEquals(failed.stderr.trimEnd().includes('\n'), false)

    const silent = await tracker(['search', 'labels'], { TRACKER_DOCS_API_URL: 'http://127.0.0.1:9' })

    assertEquals(silent.code, 0)
    assertEquals(silent.stdout, failed.stdout)
    assertStringIncludes(silent.stderr, 'No results from the search of http://127.0.0.1:9')
  },
})

Deno.test({
  ...withServer,
  name: 'search with no result prints nothing on stdout and exits 0, and a limit that is no number exits 2',
  fn: async () => {
    const none = await tracker(['search', 'refund'])

    assertEquals(none.code, 0)
    assertEquals(none.stdout, '')
    assertStringIncludes(none.stderr, "No results for 'refund'.")

    const asJson = await tracker(['search', 'refund', '--json'])

    assertEquals(asJson.stdout, '[]\n')

    const limit = await tracker(['search', 'issue', '--limit', 'many'])

    assertEquals(limit.code, 2)
    assertStringIncludes(limit.stderr, "--limit takes a whole number from 1. It got 'many'.")
  },
})

Deno.test({
  ...withServer,
  name: 'a command named search or help still has a page',
  fn: async () => {
    // The trap: `search` is a child of `docs`, so `docs search` alone is a search with no query.
    const bare = await tracker(['search'])

    assertEquals(bare.code, 2)
    assertStringIncludes(bare.stderr, 'A search needs a query.')

    await tracker(['--', 'search'])

    assertEquals(requested.at(-1), '/acme/apis/tracker/docs/search/get.md')

    // A group named `search`, and an option of `docs` before the `--`.
    const outline = await tracker(['--outline', '--', 'search', 'tags'])

    assertEquals(requested.at(-1), '/acme/apis/tracker/docs/search/tags/get.md')
    assertEquals(outline.stdout, 'Command\nRead one: tracker docs --section "<heading>" -- search tags\n')

    // The trap: after the child, `--` starts the query, and `search` is a word of it.
    const query = await tracker(['search', '--limit', '1', '--', 'find', 'a', 'tag'])

    // Each line that names such a command has the `--`, so it runs as it is printed.
    assertEquals(query.stdout, 'Find a tag.  GET /search/tags\n  tracker docs -- search tags\n')

    // The trap: commander adds a `help` command to a command that has a child.
    await tracker(['help'])

    assertEquals(requested.at(-1), '/acme/apis/tracker/docs/help/get.md')
  },
})

Deno.test('in the search box the last word can be the start of a word, and the order of the words does not count', async () => {
  // The ranking of the box, with no terminal: the function that the box calls for each key.
  const ranking = `import { Command } from 'commander'
import { toLocalMatches } from '@/cli/lib/docs.ts'

const load = () => Promise.resolve(new Command())
const pages = [
  ['orders get', 'Get an order.'],
  ['orders cancel', 'Cancel an order.'],
  ['cakes list', 'List the cakes.'],
].map(([command, summary]) => ({ command, summary, method: 'GET', path: '/', page: '', hidden: false, load }))

const [query, typing] = Deno.args

console.log(toLocalMatches(pages, query, { typing: typing === 'typing' }).map(({ command }) => command).join(','))
`

  await Deno.writeTextFile(join(pinnedProject.project, 'ranking.ts'), ranking)

  const rank = async (query: string, typing: string): Promise<string> => {
    const { stdout } = await pinnedProject.deno([
      'run',
      '--quiet',
      '--allow-read',
      '--allow-env',
      'ranking.ts',
      query,
      typing,
    ])

    return stdout.trim()
  }

  // A word that is not complete matches only while it is typed.
  assertEquals(await rank('canc', 'typing'), 'orders cancel')
  assertEquals(await rank('canc', 'whole'), '')
  // The trap: only the last word can be a start, and the words can be in any order.
  assertEquals(await rank('order canc', 'typing'), 'orders cancel')
  assertEquals(await rank('canc order', 'typing'), '')
  assertEquals(await rank('cancel order', 'typing'), 'orders cancel')
})

Deno.test({
  ...withServer,
  name: 'a generated CLI finds a command by the summary of its operation',
  fn: async () => {
    const { code, stdout } = await pinnedProject.cli(['docs', 'search', 'add a cake', '--limit', '1', '--json'], site)
    const results: unknown = JSON.parse(stdout)

    assertEquals(code, 0)
    assertEquals(results, [{
      command: 'cakes create',
      method: 'POST',
      path: '/cakes',
      summary: 'Add a cake.',
      docs: 'cake-shop docs cakes create',
      // The page of the revision in the `docs` setting.
      url: `${site.CAKE_SHOP_DOCS_URL}/acme/apis/cake-shop/revisions/r1/docs/cakes/post.md`,
    }])
  },
})
