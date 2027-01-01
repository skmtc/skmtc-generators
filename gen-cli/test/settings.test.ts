/**
 * M1: command settings come from the enrichments (spec R0). Query and
 * header parameters become options (spec R10 to R15).
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { toDocumentObject, toResultTypes } from './support.ts'
import { d1Document, d1Settings } from './settingsFixtures.ts'
import { defaults, id, run, withEdits } from './run.ts'

const d1 = run({ document: d1Document, enrichments: d1Settings })

const enriched = run({
  document: d1Document,
  enrichments: withEdits(d1Settings, {
    _generator: {
      bin: 'cf',
      contextParameters: { account_id: { option: 'account', env: 'CLOUDFLARE_ACCOUNT_ID' } },
      groups: { d1: { description: 'D1 from skmtc.config.json.' } },
    },
    '/accounts/{account_id}/d1/database/{database_id}/query': {
      post: { main: { name: 'run-query', parameters: { database_id: { name: 'db' } } } },
    },
  }),
})

Deno.test('the group and name settings name the commands, not the path', () => {
  assertEquals(Object.keys(d1.artifacts).filter((path) => path.startsWith('src/cli/')).toSorted(), [
    'src/cli/d1/delete.generated.ts',
    'src/cli/d1/get.generated.ts',
    'src/cli/d1/index.generated.ts',
    'src/cli/d1/list.generated.ts',
    'src/cli/d1/query.generated.ts',
    'src/cli/d1/time-travel/index.generated.ts',
    'src/cli/d1/time-travel/restore.generated.ts',
    'src/cli/index.generated.ts',
  ])
  assertEquals(toResultTypes(d1.manifest.results).includes('error'), false)
})

Deno.test('a key of the document does not leave an operation out: the consumer chooses the operations in skmtc.config.json', () => {
  const ok = { '200': { description: 'OK' } }
  const document = toDocumentObject({
    openapi: '3.0.3',
    info: { title: 'selection', version: '1' },
    paths: {
      '/kept': { get: { responses: ok } },
      '/flagged': { get: { 'x-skip': true, responses: ok } },
    },
  }, 'selection')

  // The trap: a flag of the document must not leave the command out. isSupported is structural only.
  assertEquals(Object.keys(run({ document }).artifacts).some((path) => path.includes('flagged')), true)

  const chosen = run({ document, settings: { basePath: './src', include: [{ [id]: { '/kept': { get: [] } } }] } })

  assertEquals(Object.keys(chosen.artifacts).some((path) => path.includes('flagged')), false)
  assertEquals(Object.keys(chosen.artifacts).some((path) => path.includes('kept')), true)
})

Deno.test('the groups setting gives a group its description and its epilogue (spec R37)', () => {
  assertStringIncludes(d1.artifacts['src/cli/d1/index.generated.ts'], '.description("D1 databases.")')

  // The key `d1.time_travel` is the group `d1 time-travel`.
  const timeTravel = d1.artifacts['src/cli/d1/time-travel/index.generated.ts']

  assertStringIncludes(timeTravel, '.description("Restore a database from a bookmark.")')
  assertStringIncludes(timeTravel, `.addHelpText('after', "See the D1 docs.")`)
})

Deno.test('hidden, availability and confirmation settings shape the command', () => {
  assertStringIncludes(d1.artifacts['src/cli/d1/index.generated.ts'], '.addCommand(d1GetCommand, { hidden: true })')
  assertStringIncludes(d1.artifacts['src/cli/d1/list.generated.ts'], '.summary("[beta] List D1 Databases")')

  const remove = d1.artifacts['src/cli/d1/delete.generated.ts']

  assertStringIncludes(remove, `.option('-f, --force', 'Skip the confirmation question.')`)
  assertStringIncludes(remove, '"confirm":"This deletes the database."')

  // A command that does not ask first has no --force.
  assertEquals(d1.artifacts['src/cli/d1/list.generated.ts'].includes('--force'), false)
})

Deno.test('query parameters become options, with their value kind and help', () => {
  const list = d1.artifacts['src/cli/d1/list.generated.ts']

  assertStringIncludes(list, `.addOption(new Option('--name <value>', "A database name to search for."))`)
  // The schema default is shown, not sent: no .default() call (spec R12).
  assertStringIncludes(
    list,
    `.addOption(new Option('--page <value>', "Page number. (default: 1)").argParser(parseInteger))`,
  )
  assertStringIncludes(list, `.addOption(new Option('--order <value>', "Sort order.").choices(["asc","desc"]))`)
  assertStringIncludes(list, `import {parseInteger} from '@/cli/lib/parse.ts'`)
  // Auth is global (spec R14): the Authorization header is no option.
  assertEquals(list.toLowerCase().includes('--authorization'), false)
})

Deno.test('a parameter whose name is taken gets its location as a suffix, and overrides apply', () => {
  const restore = d1.artifacts['src/cli/d1/time-travel/restore.generated.ts']

  // `force` is a built-in option name (spec R15).
  assertStringIncludes(restore, `.addOption(new Option('--force-query', "Restore over newer data."))`)
  assertStringIncludes(restore, `.addOption(new Option('--cf-version <value>', "API version."))`)
  // The `required` setting of the parameter.
  assertStringIncludes(
    restore,
    `.addOption(new Option('--bookmark <value>', "A bookmark to restore to.").makeOptionMandatory())`,
  )
})

Deno.test('positionals follow the path template, not the declaration order', () => {
  // The trap: `query` declares database_id before account_id.
  const query = d1.artifacts['src/cli/d1/query.generated.ts']

  assertEquals(query.indexOf("'<account-id>'") < query.indexOf("'<database-id>'"), true)
})

Deno.test('a setting changes its command only, and the others keep theirs', () => {
  assertEquals(toResultTypes(enriched.manifest.results).includes('error'), false)

  // The edit sets `name`; `group` stays as it was.
  assertEquals(enriched.artifacts['src/cli/d1/query.generated.ts'], undefined)

  const runQuery = enriched.artifacts['src/cli/d1/run-query.generated.ts']

  assertStringIncludes(runQuery, "new Command('run-query')")
  assertStringIncludes(runQuery, `.addArgument(new Argument('<db>', "D1 database identifier (UUID)."))`)
  assertStringIncludes(runQuery, 'To see the request, run: cf d1 run-query --schema')

  // The edit of the `groups` setting replaces the help of `d1`.
  assertStringIncludes(
    enriched.artifacts['src/cli/d1/index.generated.ts'],
    '.description("D1 from skmtc.config.json.")',
  )
  assertStringIncludes(enriched.artifacts['src/cli/index.generated.ts'], "new LazyProgram('cf')")
})

Deno.test('a context parameter is no positional on any command (spec R8)', () => {
  for (const [path, content] of Object.entries(enriched.artifacts)) {
    assertEquals(content.includes('<account-id>'), false, path)
  }

  // Without the enrichment, account_id is an ordinary parent: a required option (R7).
  assertStringIncludes(
    d1.artifacts['src/cli/d1/list.generated.ts'],
    `.addOption(new Option('--account-id <value>', "").makeOptionMandatory())`,
  )

  // Instead, the program has one global option for it.
  assertStringIncludes(
    enriched.artifacts['src/cli/index.generated.ts'],
    `.option('--account <value>', "(else CLOUDFLARE_ACCOUNT_ID)")`,
  )
})

Deno.test('the description enrichment replaces info.description in the program help (spec R25)', () => {
  const program = (description?: string): string =>
    run({
      document: toDocumentObject({
        openapi: '3.0.3',
        info: { title: 'Docs site', version: '1', description: 'Welcome to our API documentation site.' },
        paths: { '/ping': { get: { responses: { '200': { description: 'OK' } } } } },
      }, 'docs site'),
      enrichments: description === undefined ? undefined : { _generator: { description } },
    }).artifacts['src/cli/index.generated.ts']

  assertStringIncludes(program(), '.description("Welcome to our API documentation site.")')
  assertStringIncludes(program('Cloudflare API commands.'), '.description("Cloudflare API commands.")')
  // The trap: the document's text must not show as well.
  assertEquals(program('Cloudflare API commands.').includes('Welcome'), false)
})

Deno.test('only the subject is a positional: parents are required options, and a list has none (spec R7)', () => {
  // As in cf: `tunnels connectors get <connector-id> --tunnel-id …`.
  const ok = { '200': { description: 'OK' } }
  const id = (name: string) => ({ name, in: 'path', required: true, schema: { type: 'string' } })
  const nested = run({
    document: toDocumentObject({
      openapi: '3.0.3',
      info: { title: 'Nested', version: '1' },
      paths: {
        '/tunnels/{tunnel_id}/connectors': { get: { parameters: [id('tunnel_id')], responses: ok } },
        '/tunnels/{tunnel_id}/connectors/{connector_id}': {
          get: { parameters: [id('tunnel_id'), id('connector_id')], responses: ok },
        },
      },
    }, 'nested'),
  })
  const get = nested.artifacts['src/cli/tunnels/connectors/get.generated.ts']
  const list = nested.artifacts['src/cli/tunnels/connectors/list.generated.ts']

  assertStringIncludes(get, `.addArgument(new Argument('<connector-id>'`)
  assertStringIncludes(get, `new Option('--tunnel-id <value>', "").makeOptionMandatory()`)
  // The trap: positionals for every level made the order of ids the user's problem.
  assertEquals(get.includes(`'<tunnel-id>'`), false)
  assertEquals(list.includes('new Argument('), false)
  assertStringIncludes(list, `new Option('--tunnel-id <value>', "").makeOptionMandatory()`)
})

Deno.test('a subject with a default is an option, not a positional, as in cf (spec R7)', () => {
  // Cloudflare's ai-search namespace commands: `--namespace`, which defaults to `default`.
  const withDefault = run({
    document: toDocumentObject({
      openapi: '3.0.3',
      info: { title: 'Defaults', version: '1' },
      paths: {
        '/namespaces/{name}/search': {
          post: {
            parameters: [{ name: 'name', in: 'path', required: true, schema: { type: 'string' } }],
            responses: { '200': { description: 'OK' } },
          },
        },
      },
    }, 'withDefault'),
    enrichments: { '/namespaces/{name}/search': { post: { main: { parameters: { name: { default: 'default' } } } } } },
  })
  const search = withDefault.artifacts['src/cli/namespaces/search.generated.ts']

  // The trap: a positional with a default cannot be left out before other positionals.
  assertEquals(search.includes('new Argument('), false)
  assertStringIncludes(search, `new Option('--name <value>', "").makeOptionMandatory().default("default")`)
})

Deno.test('the enrichment defaults name an option whose own name is taken, and no other (spec R15)', () => {
  const restore = '/accounts/{account_id}/d1/database/{database_id}/time_travel/restore'
  const seeded = JSON.parse(JSON.stringify(defaults({ document: d1Document })))
  const { parameters } = seeded[restore].post.main

  // `--force` is a built-in option, so the query parameter `force` gets its location.
  assertEquals(parameters.force, { name: 'force-query' })
  // `cf-version` keeps its own name, so the defaults say nothing about it.
  assertEquals(parameters['cf-version'], undefined)
})

Deno.test('a run does not choose a name for an option whose name is taken: it writes no file and names the setting', () => {
  const { artifacts, logs } = run({ document: d1Document, seed: false })

  assertEquals(artifacts, {})
  assertStringIncludes(
    JSON.stringify(logs),
    "the option name '--force' of 'force' is already taken. Give it another name: the 'name' setting of the parameter",
  )
})
