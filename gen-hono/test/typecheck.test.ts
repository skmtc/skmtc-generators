/**
 * The ground-truth gate: generate the fixture's server, put the hand-written
 * files beside it, compile the whole against Hono and zod, and send it
 * requests. A pinned string is just as happy to pin output that cannot
 * type-check, or a route that serves the wrong thing.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write/run/net, which
 * the default test task does not grant.
 */
import { assertEquals } from '@std/assert'
import { checkGenerated, runE2eFixture } from '@skmtc/test-support'
import honoEntry from '../mod.ts'
import { honoDocument } from '@skmtc/test-support/documents/fixture.hono'
import { consumer, deps, searchHandlers, sessionsHandlers, usersHandlers } from './handwritten.ts'
import { peers } from './peers.ts'

Deno.test({
  name: 'typecheck - the generated server compiles against Hono and answers as the document says',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = runE2eFixture({
      peers,
      id: '@skmtc/gen-hono',
      entry: honoEntry,
      document: honoDocument,
    })

    // A failed run renders no files, and nothing then fails the check:
    // nine routes, the app and seven models.
    assertEquals(Object.keys(artifacts).length, 17)

    assertEquals(
      await checkGenerated({
        artifacts: {
          ...artifacts,
          'src/routes/deps.ts': deps,
          'src/routes/handlers/users.ts': usersHandlers,
          'src/routes/handlers/search.ts': searchHandlers,
          'src/routes/handlers/sessions.ts': sessionsHandlers,
          'src/consumer.ts': consumer,
        },
        imports: {
          zod: 'npm:zod@4.6.7',
          hono: 'npm:hono@4.13.23',
          'hono/client': 'npm:hono@4.13.23/client',
          '@hono/zod-validator': 'npm:@hono/zod-validator@0.9.1',
        },
      }),
      [],
    )
  },
})
