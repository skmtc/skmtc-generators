/**
 * The enrichment defaults (spec §4.1): `toEnrichmentDefaults` gives a `name`
 * to each option whose own name is taken, from the operation alone.
 * `skmtc describe` reports them. No key of the document is read, by the
 * defaults or by a run: a project writes what such keys say as settings.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { defaults, run } from './run.ts'
import { toDocumentObject } from './support.ts'

const ok = { '200': { description: 'OK' } }
const accountId = { name: 'account_id', in: 'path', required: true, schema: { type: 'string' } }
const buckets = '/accounts/{account_id}/r2/buckets'
const bucket = '/accounts/{account_id}/r2/buckets/{bucket_name}'

/** A document with the keys of other tools on its operations, parameters and schemas, as Cloudflare's has. */
const keyedDocument = toDocumentObject({
  openapi: '3.0.3',
  info: { title: 'Keyed fixture', version: '1' },
  'x-forge-commands': {
    r2: { description: 'R2 from a key.' },
    'accounts.r2': { description: 'R2 from a key.' },
    'accounts r2': { description: 'R2 from a key.' },
  },
  paths: {
    [buckets]: {
      get: {
        'x-fern-sdk-group-name': 'r2.buckets',
        'x-fern-sdk-method-name': 'list',
        'x-forge-hidden': true,
        'x-forge-aliases': [{ 'x-forge-group-name': 'r2', 'x-forge-method-name': 'ls' }],
        summary: 'List buckets',
        parameters: [accountId],
        responses: ok,
      },
      post: {
        'x-forge-group-name': 'r2.buckets',
        'x-forge-method-name': 'make',
        'x-forge-require-confirmation': 'Sure?',
        summary: 'Create a bucket',
        parameters: [accountId],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  jurisdiction: { type: 'string', 'x-fern-property-name': 'region' },
                  secret: { type: 'string', 'x-sensitive': true },
                  force: { type: 'boolean' },
                },
              },
            },
          },
        },
        responses: ok,
      },
    },
    [bucket]: {
      delete: {
        summary: 'Delete a bucket',
        parameters: [
          accountId,
          {
            name: 'bucket_name',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            'x-fern-parameter-name': 'bucket',
          },
          { name: 'cf-token', in: 'header', schema: { type: 'string', 'x-sensitive': true } },
        ],
        responses: ok,
      },
    },
  },
}, 'keyedDocument')

/** The enrichment defaults as JSON carries them: settings with no value are gone. */
const enrichmentDefaults = JSON.parse(JSON.stringify(defaults({ document: keyedDocument })))

/** What a project writes for the keys of {@link keyedDocument}. */
const settings = {
  _generator: { groups: { r2: { description: 'R2 storage.' } } },
  [buckets]: {
    get: { main: { group: 'r2.buckets', name: 'list', availability: 'beta' } },
    post: {
      main: {
        group: 'r2.buckets',
        name: 'make',
        properties: { jurisdiction: { name: 'region' }, secret: { sensitive: true } },
      },
    },
  },
  [bucket]: {
    delete: {
      main: {
        group: 'r2.buckets',
        name: 'delete',
        parameters: { bucket_name: { name: 'bucket' }, 'cf-token': { sensitive: true } },
      },
    },
  },
}

Deno.test('the enrichment defaults name an option whose own name is taken, and read no key of the document', () => {
  // `--force` is a built-in option, so the body property `force` gets its location.
  assertEquals(enrichmentDefaults, {
    [buckets]: { post: { main: { properties: { force: { name: 'force-body' } } } } },
  })
})

Deno.test('a run reads no key of the document: with no settings, method and path name the commands', () => {
  const { artifacts } = run({ document: keyedDocument })

  assertEquals(Object.keys(artifacts).filter((path) => path.startsWith('src/cli/r2/')), [])

  const list = artifacts['src/cli/accounts/r2/buckets/list.generated.ts']
  const create = artifacts['src/cli/accounts/r2/buckets/create.generated.ts']
  const remove = artifacts['src/cli/accounts/r2/buckets/delete.generated.ts']

  // The trap: each key below would change its command if a run read it.
  assertEquals(artifacts['src/cli/accounts/r2/buckets/index.generated.ts'].includes('hidden: true'), false)
  assertEquals(Object.values(artifacts).some((text) => text.includes('R2 from a key.')), false)
  assertStringIncludes(list, "new Command('list')")
  // A confirmation would add the prompt and the option `-f, --force`.
  assertEquals(create.includes('confirmRequest'), false)
  assertEquals(create.includes('-f, --force'), false)
  assertStringIncludes(create, `'--jurisdiction <value>'`)
  assertStringIncludes(remove, `'<bucket-name>'`)
  assertEquals(remove.includes('withSecrets'), false)
})

Deno.test('the settings of a project give the commands their groups, names and options', () => {
  const { artifacts } = run({ document: keyedDocument, enrichments: settings })

  assertEquals(
    Object.keys(artifacts).filter((path) => path.startsWith('src/cli/r2/')).toSorted(),
    [
      'src/cli/r2/buckets/delete.generated.ts',
      'src/cli/r2/buckets/index.generated.ts',
      'src/cli/r2/buckets/list.generated.ts',
      'src/cli/r2/buckets/make.generated.ts',
      'src/cli/r2/index.generated.ts',
    ],
  )
  assertStringIncludes(artifacts['src/cli/r2/index.generated.ts'], ".description('R2 storage.')")
  assertStringIncludes(artifacts['src/cli/r2/buckets/list.generated.ts'], '[beta]')
  // A sensitive parameter is masked, and a parameter takes the name of its setting.
  assertStringIncludes(
    artifacts['src/cli/r2/buckets/delete.generated.ts'],
    `headers: {'cf-token': args['cf-token']}}), ["cf-token"]))`,
  )
  assertStringIncludes(artifacts['src/cli/r2/buckets/delete.generated.ts'], `'<bucket>'`)
  assertStringIncludes(artifacts['src/cli/r2/buckets/make.generated.ts'], `'--region <value>'`)
  // The settings are an edit of the defaults: the name of the defaults is still there.
  assertStringIncludes(artifacts['src/cli/r2/buckets/make.generated.ts'], `'--force-body'`)
})

Deno.test('the enrichment defaults, written into skmtc.config.json by hand, give what a host gives', () => {
  assertEquals(
    run({ document: keyedDocument }).artifacts,
    run({ document: keyedDocument, seed: false, enrichments: enrichmentDefaults }).artifacts,
  )
})
