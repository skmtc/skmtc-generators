/**
 * One operation, several commands (spec R3a): each variant of the operation
 * in the config is a command, with the settings of its own enrichment only.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import type { OpenAPIV3 } from 'openapi-types'
import { defaults, run } from './run.ts'
import { assertNoResultErrors, toDocumentObject } from './support.ts'

const status = '/a/{id}/status'

/**
 * As Cloudflare's `PATCH .../instances/{id}/status`: one body for several
 * commands. Its own command, from method and path, is `a status edit`.
 */
const statusDocument: OpenAPIV3.Document = toDocumentObject({
  openapi: '3.0.3',
  info: { title: 'Alias API', version: '1.0.0' },
  paths: {
    [status]: {
      patch: {
        summary: 'Edit status',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['pause', 'restart'] },
                  rollback: { type: 'boolean' },
                  from: { type: 'object', properties: { count: { type: 'integer' }, name: { type: 'string' } } },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'OK' } },
      },
    },
  },
}, 'statusDocument')

/** A run with `variants` as the variants of the operation in the config. */
const runVariants = (variants: Record<string, unknown>) =>
  run({ document: statusDocument, enrichments: { [status]: { patch: variants } } })

const commandFiles = (artifacts: Record<string, string>): string[] =>
  Object.keys(artifacts).filter((path) => path.startsWith('src/cli/a/') && !path.endsWith('index.generated.ts'))
    .toSorted()

Deno.test("each variant is a command, and the operation's own command is not (spec R3a)", () => {
  const { artifacts, manifest } = runVariants({
    main: { group: 'a', name: 'pause' },
    'a-terminate': { group: 'a', name: 'terminate' },
  })

  assertNoResultErrors(manifest)
  assertEquals(commandFiles(artifacts), ['src/cli/a/pause.generated.ts', 'src/cli/a/terminate.generated.ts'])
})

Deno.test('with no variants in the config, the operation is one command, which method and path name', () => {
  const { artifacts } = run({ document: statusDocument })

  assertEquals(commandFiles(artifacts), ['src/cli/a/status/edit.generated.ts'])
  // The defaults have `main` only, and here no option name is taken.
  assertEquals(defaults({ document: statusDocument }), undefined)
})

Deno.test('a variant has its own settings and takes none of another', () => {
  const { artifacts } = runVariants({
    main: { group: 'a', name: 'pause', hidden: true, availability: 'beta' },
    'a-terminate': { group: 'a', name: 'terminate', confirm: 'Sure?' },
  })
  const pause = artifacts['src/cli/a/pause.generated.ts']
  const terminate = artifacts['src/cli/a/terminate.generated.ts']

  // The trap: `main` is beta, but another variant does not fall back to it.
  assertStringIncludes(pause, '[beta]')
  assertEquals(terminate.includes('[beta]'), false)
  assertEquals(pause.includes('--force'), false)
  assertStringIncludes(terminate, "'-f, --force'")
  assertStringIncludes(terminate, '"confirm":"Sure?"')
  // Both send the same request.
  assertStringIncludes(pause, '"method":"PATCH","path":"/a/{id}/status"')
  assertStringIncludes(terminate, '"method":"PATCH","path":"/a/{id}/status"')
  // A hidden command is still added to its group.
  assertStringIncludes(artifacts['src/cli/a/index.generated.ts'], 'aPauseCommand, { hidden: true }')
})

Deno.test('a variant sets and hides body properties with its own overrides', () => {
  const { artifacts, manifest } = runVariants({
    main: {
      group: 'a',
      name: 'pause',
      parameters: { id: { description: 'The instance.' } },
      properties: { status: { default: 'pause', hidden: true }, from: { hidden: true } },
    },
    'a-restart': {
      group: 'a',
      name: 'restart',
      properties: { status: { default: 'restart', hidden: true }, rollback: { hidden: true } },
    },
  })
  const pause = artifacts['src/cli/a/pause.generated.ts']
  const restart = artifacts['src/cli/a/restart.generated.ts']

  assertNoResultErrors(manifest)
  // Each command sends its own status, and help does not list the option.
  assertStringIncludes(
    pause,
    `'--status <value>', "(required in the body)").choices(["pause","restart"]).default("pause").hideHelp()`,
  )
  assertStringIncludes(restart, `.default("restart").hideHelp()`)
  // A hidden object hides each option inside it.
  assertStringIncludes(pause, `'--from-count <value>', "").argParser(parseInteger).hideHelp()`)
  assertStringIncludes(pause, `'--from-name <value>', "").hideHelp()`)
  assertStringIncludes(pause, `new Option('--rollback', ""))\n`)
  // The other variant hides other properties.
  assertStringIncludes(restart, `new Option('--rollback', "").hideHelp()`)
  assertStringIncludes(restart, `'--from-name <value>', ""))\n`)
  assertStringIncludes(pause, `new Argument('<id>', "The instance.")`)
})

Deno.test('a property override sets the help and the choices of its option, and a null default sends none', () => {
  const { artifacts, manifest } = runVariants({
    main: {
      group: 'a',
      name: 'edit',
      properties: {
        status: { description: 'What to do.', choices: ['pause'] },
        rollback: { hidden: true },
        // As cf reads it: no default, so nothing is sent for it.
        'from.count': { default: null },
      },
    },
  })
  const edit = artifacts['src/cli/a/edit.generated.ts']

  assertNoResultErrors(manifest)
  assertStringIncludes(edit, `'--status <value>', "What to do. (required in the body)").choices(["pause"]))\n`)
  assertStringIncludes(edit, `new Option('--rollback', "").hideHelp()`)
  assertStringIncludes(edit, `'--from-count <value>', "").argParser(parseInteger))\n`)
})

Deno.test('a variant name can have several words', () => {
  const { artifacts, manifest } = runVariants({
    main: { group: 'a', name: 'pause' },
    'kv-namespace-api-tokens-create-token': { group: 'kv_namespace.apiTokens', name: 'createToken' },
  })

  assertNoResultErrors(manifest)
  assertEquals(
    Object.keys(artifacts).includes('src/cli/kv-namespace/api-tokens/create-token.generated.ts'),
    true,
  )
})
