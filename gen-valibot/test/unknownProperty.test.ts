/**
 * A property with no schema (`{}`) is `v.unknown()`. It is optional or
 * required like any other.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { valibotEntry } from '../src/mod.ts'

const { artifacts } = runE2eFixture({
  peers,
  id: '@skmtc/gen-valibot',
  entry: valibotEntry,
  document: {
    openapi: '3.0.3',
    info: { title: 'Fixture API', version: '1.0.0' },
    paths: {},
    components: {
      schemas: {
        Thing: {
          type: 'object',
          required: ['payload'],
          properties: { extra: {}, payload: {} }
        }
      }
    }
  }
})

// The trap: valibot requires the key of a bare `v.unknown()` property to be
// present, so a value that leaves an optional key out is refused.
Deno.test('an optional property with no schema is optional, a required one is not', () => {
  assertStringIncludes(
    artifacts['src/types/thing.generated.ts'],
    'v.object({extra: v.optional(v.unknown()), payload: v.unknown()})'
  )
})

Deno.test('additionalProperties of `true` and of `{}` give the same output, alone and beside properties', () => {
  const toOpen = (additionalProperties: true | Record<string, never>): Record<string, string> =>
    runE2eFixture({
      peers,
      id: '@skmtc/gen-valibot',
      entry: valibotEntry,
      document: {
        openapi: '3.0.3',
        info: { title: 'Fixture API', version: '1.0.0' },
        paths: {},
        components: {
          schemas: {
            Labels: { type: 'object', additionalProperties },
            Cake: { type: 'object', properties: { id: { type: 'string' } }, additionalProperties }
          }
        }
      }
    }).artifacts

  const open = toOpen(true)

  assertStringIncludes(open['src/types/labels.generated.ts'], 'v.record(v.string(), v.unknown())')
  assertStringIncludes(open['src/types/cake.generated.ts'], 'v.objectWithRest({id: v.optional(v.string())}, v.unknown())')
  assertEquals(toOpen({}), open)
})
