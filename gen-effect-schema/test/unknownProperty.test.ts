/**
 * A property with no schema (`{}`) is `Schema.Unknown`. It is optional or
 * required like any other.
 */
import { assertStringIncludes } from '@std/assert'
import { runE2eFixture } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { effectSchemaEntry } from '../src/mod.ts'

const { artifacts } = runE2eFixture({
  peers,
  id: '@skmtc/gen-effect-schema',
  entry: effectSchemaEntry,
  document: {
    openapi: '3.0.3',
    info: { title: 'Fixture API', version: '1.0.0' },
    paths: {},
    components: {
      schemas: {
        Thing: {
          type: 'object',
          required: ['payload'],
          properties: { extra: {}, payload: {} },
        },
      },
    },
  },
})

// The trap: Effect requires the key of a bare `Schema.Unknown` property to be
// present, so a value that leaves an optional key out is refused.
Deno.test('an optional property with no schema is optional, a required one is not', () => {
  const file = Object.values(artifacts).join('\n')

  assertStringIncludes(file, 'extra: Schema.optional(Schema.Unknown)')
  assertStringIncludes(file, 'payload: Schema.Unknown')
})
