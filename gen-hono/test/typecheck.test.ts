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
import type { OpenAPIV3 } from 'openapi-types'
import honoEntry from '../mod.ts'
import { honoDocument } from '@skmtc/test-support/documents/fixture.hono'
import {
  aHandlers,
  aItemsAloneHandlers,
  aItemsHandlers,
  consumer,
  deps,
  itemsHandlers,
  searchHandlers,
  sessionsHandlers,
  usersHandlers,
} from './handwritten.ts'
import { peers } from './peers.ts'

/** What the generated files and the hand-written ones import. */
const imports = {
  zod: 'npm:zod@4.6.7',
  hono: 'npm:hono@4.13.23',
  'hono/client': 'npm:hono@4.13.23/client',
  '@hono/zod-validator': 'npm:@hono/zod-validator@0.9.1',
}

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
    // nine routes, the app and eight models.
    assertEquals(Object.keys(artifacts).length, 18)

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
        imports,
      }),
      [],
    )
  },
})

Deno.test({
  name:
    'typecheck - two operations that get one name, with different requests and responses, compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const toOperation = (
      type: 'string' | 'integer',
      responses: OpenAPIV3.ResponsesObject,
    ): OpenAPIV3.PathItemObject => ({
      get: {
        tags: ['items'],
        parameters: [{ name: 'limit', in: 'query', required: true, schema: { type } }],
        responses,
      },
    })

    const { artifacts } = runE2eFixture({
      peers,
      id: '@skmtc/gen-hono',
      entry: honoEntry,
      document: {
        openapi: '3.0.3',
        info: { title: 'One name', version: '1.0.0' },
        paths: {
          '/items': toOperation('string', { '204': { description: 'done' } }),
          '/items?': toOperation('integer', {
            '200': {
              description: 'ok',
              content: { 'application/json': { schema: { type: 'string' } } },
            },
          }),
        },
      },
    })

    // A failed run renders no files, and nothing then fails the check:
    // the file of the two routes, the app and the model of the response.
    assertEquals(Object.keys(artifacts).length, 3)

    assertEquals(
      await checkGenerated({
        artifacts: {
          ...artifacts,
          'src/routes/deps.ts': deps,
          'src/routes/handlers/items.ts': itemsHandlers,
        },
        imports,
      }),
      [],
    )
  },
})

Deno.test({
  name: 'typecheck - operations of two folders that get one name compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const toOperation = (type: 'string' | 'integer'): OpenAPIV3.PathItemObject => ({
      get: {
        parameters: [{ name: 'limit', in: 'query', required: true, schema: { type } }],
        responses: { '204': { description: 'done' } },
      },
    })

    const { artifacts } = runE2eFixture({
      peers,
      id: '@skmtc/gen-hono',
      entry: honoEntry,
      document: {
        openapi: '3.0.3',
        info: { title: 'One name', version: '1.0.0' },
        paths: {
          '/a/items': toOperation('string'),
          '/a-items': toOperation('integer'),
          '/a/items2': toOperation('string'),
        },
      },
    })

    // The files of the three routes, and the app.
    assertEquals(Object.keys(artifacts).length, 4)

    assertEquals(
      await checkGenerated({
        artifacts: {
          ...artifacts,
          'src/routes/deps.ts': deps,
          'src/routes/handlers/a.ts': aHandlers,
          'src/routes/handlers/aItems.ts': aItemsHandlers,
        },
        imports,
      }),
      [],
    )
  },
})

Deno.test({
  name: 'typecheck - a server with an operation that the run leaves out compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const toOperation = (): OpenAPIV3.PathItemObject => ({
      get: {
        parameters: [{ name: 'limit', in: 'query', schema: { type: 'string' } }],
        responses: { '204': { description: 'done' } },
      },
    })

    const { artifacts } = runE2eFixture({
      peers,
      id: '@skmtc/gen-hono',
      entry: honoEntry,
      document: {
        openapi: '3.0.3',
        info: { title: 'One name', version: '1.0.0' },
        paths: { '/a/items': toOperation(), '/a-items': toOperation() },
      },
      skip: { '/a/items': { get: [] } },
    })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'src/routes/aItems/getApiAItemsRoute.generated.ts',
      'src/routes/app.generated.ts',
    ])

    assertEquals(
      await checkGenerated({
        artifacts: {
          ...artifacts,
          'src/routes/deps.ts': deps,
          'src/routes/handlers/aItems.ts': aItemsAloneHandlers,
        },
        imports,
      }),
      [],
    )
  },
})
