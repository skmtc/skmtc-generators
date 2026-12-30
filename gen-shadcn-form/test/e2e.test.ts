/**
 * A full Parse → Generate → Render run over a shared fixture. Artifact keys and
 * import text are where a host-specific path separator shows (an OS-aware
 * `join` spelled `@/types/x.ts` as `@\types\x.ts` on Windows), so they are
 * pinned here and run on both the Linux and the Windows runner.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { assertNoResultErrors, operationDocument, runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import type { OpenAPIV3 } from 'openapi-types'
import { ShadcnFormEntry } from '../src/mod.ts'

/** The label of a field, as a document writes it. */
type XLabel = { 'x-label': string }

const { artifacts } = runE2eFixture({
  peers,
  id: '@skmtc/gen-shadcn-form',
  entry: ShadcnFormEntry,
  document: operationDocument
})

Deno.test('e2e - artifact keys are forward-slash paths under basePath', () => {
  assertEquals(Object.keys(artifacts).sort(), [
    'src/demo.tsx',
    'src/forms/CreateUsersForm.generated.tsx',
    'src/services/useCreateApiUsers.generated.ts',
    'src/types/newUser.generated.ts',
    'src/types/user.generated.ts'
  ])
})

Deno.test('e2e - generated imports name workspace paths with forward slashes', () => {
  assertStringIncludes(
    artifacts['src/demo.tsx'],
    `import {CreateUsersForm} from '@/forms/CreateUsersForm.generated.tsx'`
  )
})

// The trap: a header written into quotes by hand ends at its own quote
// (`Partner's`), and a column without `x-label` showed the text 'undefined'.
Deno.test('e2e - table headers are escaped, and fall back to the property name', () => {
  const labelled: OpenAPIV3.NonArraySchemaObject & XLabel = {
    type: 'string',
    'x-label': "Partner's name"
  }
  const rows: OpenAPIV3.SchemaObject = {
    type: 'array',
    items: { type: 'object', properties: { name: labelled, size: { type: 'number' } } }
  }
  const document: OpenAPIV3.Document = {
    ...operationDocument,
    components: {
      schemas: { ...operationDocument.components?.schemas, NewUser: { type: 'object', properties: { rows } } }
    }
  }

  const { artifacts: tableArtifacts } = runE2eFixture({ peers, id: '@skmtc/gen-shadcn-form', entry: ShadcnFormEntry, document })

  assertStringIncludes(
    tableArtifacts['src/forms/CreateUsersForm.generated.tsx'],
    "headers={['Partner\\'s name', 'size']}"
  )
})

/** The form for `POST /users`, whose request body has these properties. */
const toForm = (properties: Record<string, OpenAPIV3.SchemaObject>): string => {
  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-shadcn-form',
    entry: ShadcnFormEntry,
    document: {
      ...operationDocument,
      components: {
        schemas: { ...operationDocument.components?.schemas, NewUser: { type: 'object', properties } }
      }
    }
  })

  assertNoResultErrors(manifest)

  return artifacts['src/forms/CreateUsersForm.generated.tsx']
}

/** The label of every table, in order. */
const toTableLabels = (form: string): string[] =>
  Array.from(form.matchAll(/<ListInput\s+label="([^"]*)"/g), ([, label]) => label)

const tags: OpenAPIV3.ArraySchemaObject = { type: 'array', items: { type: 'string' } }
const rows: OpenAPIV3.ArraySchemaObject = {
  type: 'array',
  items: { type: 'object', properties: { size: { type: 'number' } } }
}

// The label of a table with no `x-label` was the text 'undefined'.
Deno.test('e2e - a table with no x-label has the name of its property as its label', () => {
  assertEquals(toTableLabels(toForm({ tags, rows })), ['tags', 'rows'])
})

// The trap: a number had no label, and each other input had the name of its property.
Deno.test('e2e - a number with no x-label has the name of its property as its label', () => {
  const labelled: OpenAPIV3.NonArraySchemaObject & XLabel = { type: 'number', 'x-label': 'Rate' }
  const form = toForm({ rating: { type: 'number' }, rate: labelled })
  const labels = Array.from(form.matchAll(/<NumberField[^/]*label="([^"]*)"/g), ([, label]) => label)

  assertEquals(labels, ['rating', 'Rate'])
})

Deno.test('e2e - a table inside an object, a row or a list has the name of the property, with no path', () => {
  const form = toForm({
    profile: { type: 'object', properties: { tags } },
    teams: { type: 'array', items: { type: 'object', properties: { rows } } },
    grid: { type: 'array', items: tags }
  })

  assertEquals(toTableLabels(form), ['tags', 'teams', 'rows', 'grid', 'grid'])
})

Deno.test('e2e - a table takes the x-label of its list before the one of its items', () => {
  const labelledItem: OpenAPIV3.NonArraySchemaObject & XLabel = { type: 'string', 'x-label': 'Tag' }
  const labelledList: OpenAPIV3.ArraySchemaObject & XLabel = { type: 'array', items: labelledItem, 'x-label': 'Tags' }

  assertEquals(toTableLabels(toForm({ a: labelledList, b: { type: 'array', items: labelledItem } })), ['Tags', 'Tag'])
})

/** Two operations that give one name: `POST /orders` and `POST /orders.`. */
const oneNameDocument: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: { title: 'One name', version: '1.0.0' },
  paths: Object.fromEntries(
    ['/orders', '/orders.'].map(path => [
      path,
      {
        post: {
          requestBody: {
            required: true,
            content: {
              'application/json': { schema: { type: 'object', properties: { id: { type: 'string' } } } }
            }
          },
          responses: { '200': { description: 'ok', content: { 'application/json': { schema: { type: 'string' } } } } }
        }
      }
    ])
  )
}

// The class that gives the path of the demo page claimed the name of each form again.
Deno.test('e2e - two forms with one name give one warning, and the demo page imports both', () => {
  const { artifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-shadcn-form',
    entry: ShadcnFormEntry,
    document: oneNameDocument
  })

  const claimants = manifest.parseIssues
    .filter(({ type, location }) => type === 'DUPLICATE_NAME' && location.startsWith('@skmtc/gen-shadcn-form|'))
    .map(({ location }) => location)

  assertEquals(claimants, ['@skmtc/gen-shadcn-form|/orders.|post|main'])
  assertStringIncludes(artifacts['src/demo.tsx'], 'CreateOrdersForm2')
})
