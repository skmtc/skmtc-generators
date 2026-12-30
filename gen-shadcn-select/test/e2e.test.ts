/**
 * A full Parse → Generate → Render run over a shared fixture. Artifact keys and
 * import text are where a host-specific path separator shows (an OS-aware
 * `join` spelled `@/types/x.ts` as `@\types\x.ts` on Windows), so they are
 * pinned here and run on both the Linux and the Windows runner.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { assertNoResultErrors, listDocument, operationDocument, runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { ShadcnSelectApiEntry } from '../src/mod.ts'

const { artifacts } = runE2eFixture({
  peers,
  id: '@skmtc/gen-shadcn-select',
  entry: ShadcnSelectApiEntry,
  document: operationDocument
})

Deno.test('e2e - artifact keys are forward-slash paths under basePath', () => {
  assertEquals(Object.keys(artifacts).sort(), [
    'src/inputs/UsersSelect.generated.tsx',
    'src/services/useGetApiUsers.generated.ts',
    'src/types/getApiUsersResponse.generated.ts',
    'src/types/user.generated.ts'
  ])
})

Deno.test('e2e - generated imports name workspace paths with forward slashes', () => {
  assertStringIncludes(
    artifacts['src/inputs/UsersSelect.generated.tsx'],
    `import {useGetApiUsers} from '@/services/useGetApiUsers.generated.ts'\n`
  )
})

// #121: a list of strings, or an object with an array of strings, failed the
// whole run with "Expected object type". Only a list of objects gets a select.
Deno.test('e2e - an operation whose list items are not objects is skipped', () => {
  const { artifacts: listArtifacts, manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-shadcn-select',
    entry: ShadcnSelectApiEntry,
    document: listDocument
  })

  assertNoResultErrors(manifest)
  assertEquals(
    Object.keys(listArtifacts).filter(path => path.startsWith('src/inputs/')),
    ['src/inputs/UsersSelect.generated.tsx']
  )
})

const toSelect = (input: unknown): string => {
  const { artifacts } = runE2eFixture({
    peers,
    id: '@skmtc/gen-shadcn-select',
    entry: ShadcnSelectApiEntry,
    document: operationDocument,
    enrichments: { '/users': { get: { main: { input } } } }
  })

  return artifacts['src/inputs/UsersSelect.generated.tsx']
}

Deno.test('e2e - the input setting picks the value of an option, and the component that renders it', () => {
  const schemaPath = ['SuccessResponse', 'name']
  const module = { exportName: 'UserName', exportPath: '@/formatters/UserName.tsx' }

  assertStringIncludes(artifacts['src/inputs/UsersSelect.generated.tsx'], '{item.id}\n')
  assertStringIncludes(toSelect({ moduleSelect: { schemaPath } }), '{item.name}\n')

  const formatted = toSelect({ moduleSelect: { schemaPath, module } })

  assertStringIncludes(formatted, "import {UserName} from '@/formatters/UserName.tsx'")
  assertStringIncludes(formatted, '<UserName\n        value={item.name}\n      />')
})
