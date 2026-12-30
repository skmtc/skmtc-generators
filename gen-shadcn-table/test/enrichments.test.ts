/**
 * An empty text is a value, so it would render: an empty title or column
 * header. The enrichment schema refuses it where the setting is written.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { operationDocument, runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { ShadcnTableEntry } from '../src/mod.ts'

type Enrichments = Parameters<typeof runE2eFixture>[0]['enrichments']

const generate = (table: unknown) => {
  const enrichments: Enrichments = { '/users': { get: { main: { table } } } }

  return runE2eFixture({ peers, id: '@skmtc/gen-shadcn-table', entry: ShadcnTableEntry, document: operationDocument, enrichments })
}

const moduleSelect = { schemaPath: ['SuccessResponse', 'name'] }

const emptySettings = [
  { setting: 'title', table: { title: '' } },
  { setting: 'description', table: { description: '' } },
  { setting: 'label', table: { columns: [{ moduleSelect, label: '' }] } }
]

emptySettings.forEach(({ setting, table }) => {
  Deno.test(`enrichments - an empty ${setting} fails the run, and the message names it`, () => {
    const { artifacts, manifest } = generate(table)
    const failures = manifest.parseIssues.filter(({ type }) => type === 'RUN_FAILED')

    assertEquals(Object.keys(artifacts), [])
    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0].message, `→ ${setting}': Give a text of one character or more`)
  })
})

Deno.test('enrichments - a text renders', () => {
  const { artifacts } = generate({ title: 'Users', columns: [{ moduleSelect, label: 'Full name' }] })
  const table = artifacts['src/tables/UsersTable.generated.tsx']

  assertStringIncludes(table, 'Users</h2>')
  assertStringIncludes(table, 'title="Full name"')
})
