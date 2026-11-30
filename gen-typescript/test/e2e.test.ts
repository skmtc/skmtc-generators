/**
 * A full Parse → Generate → Render run over a shared fixture. Artifact keys and
 * import text are where a host-specific path separator shows (an OS-aware
 * `join` spelled `@/types/x.ts` as `@\types\x.ts` on Windows), so they are
 * pinned here and run on both the Linux and the Windows runner.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { modelDocument, runE2eFixture } from '@skmtc/test-support'
import { typescriptEntry } from '../src/mod.ts'

const { artifacts } = runE2eFixture({
  id: '@skmtc/gen-typescript',
  entry: typescriptEntry,
  document: modelDocument
})

Deno.test('e2e - artifact keys are forward-slash paths under basePath', () => {
  assertEquals(Object.keys(artifacts).sort(), [
    'src/types/status.generated.ts',
    'src/types/user.generated.ts'
  ])
})

Deno.test('e2e - generated imports name workspace paths with forward slashes', () => {
  assertStringIncludes(
    artifacts['src/types/user.generated.ts'],
    `import type {Status} from '@/types/status.generated.ts'\n`
  )
})

const runWithName = (name: string) =>
  runE2eFixture({
    id: '@skmtc/gen-typescript',
    entry: typescriptEntry,
    document: modelDocument,
    enrichments: { User: { main: { name } } }
  })

// The trap: `string` and `readonly` are valid names for a variable, but not for a type.
for (const name of ['string', 'readonly', 'class']) {
  Deno.test(`e2e - the name enrichment '${name}' fails the run and says so`, () => {
    const { artifacts, manifest } = runWithName(name)

    assertEquals(artifacts, {})
    assertStringIncludes(
      JSON.stringify(manifest.parseIssues),
      `gen-typescript: name '${name}' is not a valid identifier`
    )
  })
}

Deno.test('e2e - a valid name enrichment names the type and its file', () => {
  const { artifacts } = runWithName('Account')

  assertEquals(Object.keys(artifacts).sort(), [
    'src/types/account.generated.ts',
    'src/types/status.generated.ts'
  ])
  assertStringIncludes(artifacts['src/types/account.generated.ts'], 'export type Account = {')
})
