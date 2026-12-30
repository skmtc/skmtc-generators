/** Pins what the `defaults` setting does with a `$ref` that has no end, and that `name` is optional. */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { modelDocument, runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { effectSchemaEntry } from '../src/mod.ts'

// The trap: the walk to the target's default followed the loop until the stack was full.
Deno.test('defaults - a loop of refs fails the run with an error that names the loop', () => {
  const { manifest } = runE2eFixture({
    peers,
    id: '@skmtc/gen-effect-schema',
    entry: effectSchemaEntry,
    document: {
      ...modelDocument,
      components: {
        schemas: {
          LoopA: { $ref: '#/components/schemas/LoopB' },
          LoopB: { $ref: '#/components/schemas/LoopA' },
        },
      },
    },
    enrichments: { _generator: { defaults: true } },
    // Keeps the loop. By default the parser removes it.
    system: { danglingRefs: ['schema'] },
  })
  const failures = manifest.parseIssues.filter(({ type }) => type === 'RUN_FAILED')

  assertEquals(failures.length, 1)
  assertStringIncludes(failures[0].message, 'leads into a loop of $refs')
})

Deno.test('the name setting can be left out, with its subject or in it', () => {
  const toUserFiles = (User: Record<string, unknown>) =>
    Object.keys(
      runE2eFixture({
        peers,
        id: '@skmtc/gen-effect-schema',
        entry: effectSchemaEntry,
        document: modelDocument,
        enrichments: { User },
      }).artifacts,
    ).filter((path) => /(user|account)\./.test(path))

  assertEquals(toUserFiles({}), ['src/schema-effect/user.generated.ts'])
  assertEquals(toUserFiles({ main: {} }), ['src/schema-effect/user.generated.ts'])
  assertEquals(toUserFiles({ main: { name: 'Account' } }), ['src/schema-effect/account.generated.ts'])
})
