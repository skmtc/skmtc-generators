/**
 * A property with no schema (`{}`) is `unknown`. Its key is optional or
 * required like any other.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { runE2eFixture } from '@skmtc/test-support'
import { typescriptEntry } from '../src/mod.ts'

const { artifacts } = runE2eFixture({
  id: '@skmtc/gen-typescript',
  entry: typescriptEntry,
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

// The trap: a key typed `unknown` with no `?` has to be present, so a value
// that leaves an optional key out is not assignable to the type.
Deno.test('an optional property with no schema has an optional key, a required one has not', () => {
  assertStringIncludes(
    artifacts['src/types/thing.generated.ts'],
    'export type Thing = {extra?: unknown, payload: unknown};'
  )
})

Deno.test('additionalProperties of `true` and of `{}` give the same output, alone and beside properties', () => {
  const toOpen = (additionalProperties: true | Record<string, never>): Record<string, string> =>
    runE2eFixture({
      id: '@skmtc/gen-typescript',
      entry: typescriptEntry,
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

  assertStringIncludes(open['src/types/labels.generated.ts'], 'export type Labels = {[key: string]: unknown};')
  assertStringIncludes(open['src/types/cake.generated.ts'], 'export type Cake = {id?: string | undefined, [key: string]: unknown};')
  assertEquals(toOpen({}), open)
})
