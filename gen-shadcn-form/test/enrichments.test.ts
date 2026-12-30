/**
 * An empty text is a value, so it would render: a button with no text, an
 * empty title. The enrichment schema refuses it where the setting is written.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { operationDocument, runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { ShadcnFormEntry } from '../src/mod.ts'

type Enrichments = Parameters<typeof runE2eFixture>[0]['enrichments']

const generate = (subject: unknown) => {
  const enrichments: Enrichments = { '/users': { post: { main: subject } } }

  return runE2eFixture({ peers, id: '@skmtc/gen-shadcn-form', entry: ShadcnFormEntry, document: operationDocument, enrichments })
}

const moduleSelect = { schemaPath: ['RequestBody', 'name'] }

const emptySettings = [
  { setting: 'title', subject: { title: '' } },
  { setting: 'description', subject: { description: '' } },
  { setting: 'submitLabel', subject: { submitLabel: '' } },
  { setting: 'label', subject: { fields: [{ moduleSelect, label: '' }] } }
]

emptySettings.forEach(({ setting, subject }) => {
  Deno.test(`enrichments - an empty ${setting} fails the run, and the message names it`, () => {
    const { artifacts, manifest } = generate(subject)
    const failures = manifest.parseIssues.filter(({ type }) => type === 'RUN_FAILED')

    assertEquals(Object.keys(artifacts), [])
    assertEquals(failures.length, 1)
    assertStringIncludes(failures[0].message, `→ ${setting}': Give a text of one character or more`)
  })
})

Deno.test('enrichments - a text renders', () => {
  const { artifacts } = generate({ title: 'New user', submitLabel: 'Create', fields: [{ moduleSelect, label: 'Full name' }] })
  const form = artifacts['src/forms/CreateUsersForm.generated.tsx']

  assertStringIncludes(form, 'New user</h')
  assertStringIncludes(form, '<Button type="submit">Create</Button>')
  assertStringIncludes(form, 'label="Full name"')
})
