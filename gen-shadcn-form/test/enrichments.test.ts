/**
 * What an empty text in a settings file gives. It gives the default for the
 * title, the description and the button, and a field with no label.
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

const formPath = 'src/forms/CreateUsersForm.generated.tsx'

const emptySettings = [
  { setting: 'title', subject: { title: '' } },
  { setting: 'description', subject: { description: '' } },
  { setting: 'submitLabel', subject: { submitLabel: '' } }
]

emptySettings.forEach(({ setting, subject }) => {
  Deno.test(`enrichments - an empty ${setting} gives the form of a settings file with no ${setting}`, () => {
    const { artifacts, manifest } = generate(subject)

    assertEquals(manifest.parseIssues.filter(({ type }) => type === 'RUN_FAILED'), [])
    assertStringIncludes(artifacts[formPath], '<Button type="submit">Submit</Button>')
    assertEquals(artifacts, generate({}).artifacts)
  })
})

Deno.test('enrichments - an empty label gives a field with no label', () => {
  const { artifacts, manifest } = generate({ fields: [{ moduleSelect, label: '' }] })

  assertEquals(manifest.parseIssues.filter(({ type }) => type === 'RUN_FAILED'), [])

  const field = artifacts[formPath].match(/<StringField[^/]*`name`[^/]*\/>/)?.[0]

  assertStringIncludes(`${field}`, 'lens={lens.focus(`name`).defined()}')
  assertEquals(field?.includes('label'), false)
})

Deno.test('enrichments - a text renders', () => {
  const { artifacts } = generate({ title: 'New user', submitLabel: 'Create', fields: [{ moduleSelect, label: 'Full name' }] })
  const form = artifacts['src/forms/CreateUsersForm.generated.tsx']

  assertStringIncludes(form, 'New user</h')
  assertStringIncludes(form, '<Button type="submit">Create</Button>')
  assertStringIncludes(form, 'label="Full name"')
})
