/**
 * What an empty text in a settings file gives. It is the same as no setting
 * for the title and the description, and an empty header for a column.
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

const tablePath = 'src/tables/UsersTable.generated.tsx'

const emptySettings = [
  { setting: 'title', table: { title: '' } },
  { setting: 'description', table: { description: '' } }
]

emptySettings.forEach(({ setting, table }) => {
  Deno.test(`enrichments - an empty ${setting} gives the table of a settings file with no ${setting}`, () => {
    const { artifacts, manifest } = generate(table)

    assertEquals(manifest.parseIssues.filter(({ type }) => type === 'RUN_FAILED'), [])
    assertStringIncludes(artifacts[tablePath], '<DataTable')
    assertEquals(artifacts, generate({}).artifacts)
  })
})

// A column of actions has no text in its header.
Deno.test('enrichments - an empty label gives a column with an empty header', () => {
  const { artifacts, manifest } = generate({ columns: [{ moduleSelect, label: '' }] })

  assertEquals(manifest.parseIssues.filter(({ type }) => type === 'RUN_FAILED'), [])
  assertStringIncludes(
    artifacts[tablePath],
    `accessor('name', {header: ({ column }) => <DataTableColumnHeader column={column} title="" />})`
  )
})

Deno.test('enrichments - a text renders', () => {
  const { artifacts } = generate({ title: 'Users', columns: [{ moduleSelect, label: 'Full name' }] })
  const table = artifacts['src/tables/UsersTable.generated.tsx']

  assertStringIncludes(table, 'Users</h2>')
  assertStringIncludes(table, 'title="Full name"')
})
