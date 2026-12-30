/**
 * A property with no schema (`{}`) is `Schema.Unknown`. It is optional or
 * required like any other.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import type { OpenAPIV3 } from 'openapi-types'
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

const toLabels = (
  additionalProperties: boolean | Record<string, never>,
  properties?: OpenAPIV3.SchemaObject['properties'],
): string => {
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
          Labels: { type: 'object', properties, additionalProperties },
        },
      },
    },
  })

  return artifacts['src/schema-effect/labels.generated.ts']
}

// The trap: `{}` had an `isPattern` check on its key, and `true` had none.
Deno.test('a record of any value beside named keys has a plain key, from `true` and from `{}`', () => {
  const properties: OpenAPIV3.SchemaObject['properties'] = { id: { type: 'string' } }

  assertStringIncludes(toLabels(true, properties), '[Schema.Record(Schema.String, Schema.Unknown)]')
  assertEquals(toLabels({}, properties), toLabels(true, properties))
})

Deno.test('a record of any value with no named keys is the same from `true` and from `{}`', () => {
  assertStringIncludes(toLabels(true), 'Schema.Record(Schema.String, Schema.Unknown)')
  assertEquals(toLabels({}), toLabels(true))
})
