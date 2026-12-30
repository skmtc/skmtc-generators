/**
 * A full Parse → Generate → Render run over a shared fixture. Artifact keys and
 * import text are where a host-specific path separator shows (an OS-aware
 * `join` spelled `@/types/x.ts` as `@\types\x.ts` on Windows), so they are
 * pinned here and run on both the Linux and the Windows runner.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { modelDocument, runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { valibotEntry } from '../src/mod.ts'

const { artifacts } = runE2eFixture({
  peers,
  id: '@skmtc/gen-valibot',
  entry: valibotEntry,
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
    `import {status} from '@/types/status.generated.ts'\n`
  )
})

Deno.test('e2e - the name setting can be left out, with its subject or in it', () => {
  const toFiles = (User: Record<string, unknown>) =>
    Object.keys(
      runE2eFixture({
        peers,
        id: '@skmtc/gen-valibot',
        entry: valibotEntry,
        document: modelDocument,
        enrichments: { User }
      }).artifacts
    ).sort()

  assertEquals(toFiles({}), ['src/types/status.generated.ts', 'src/types/user.generated.ts'])
  assertEquals(toFiles({ main: {} }), ['src/types/status.generated.ts', 'src/types/user.generated.ts'])
  assertEquals(toFiles({ main: { name: 'account' } }), [
    'src/types/account.generated.ts',
    'src/types/status.generated.ts'
  ])
})
