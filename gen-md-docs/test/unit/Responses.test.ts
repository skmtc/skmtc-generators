import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assert, assertEquals, assertStringIncludes } from '@std/assert'
import type { OpenAPIV3 } from 'openapi-types'
import { Responses } from '../../src/snippets/Responses.ts'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toParsedDocument } from '../helpers/toParsedDocument.ts'

/** The document the snippets are written in, suffixed as the engine names a projection's file. */
const DOC = normalizeWorkspacePath('@/docs/test.generated.md')

Deno.test('Responses - renders every status code with description and schema', () => {
  const parsed = toParsedDocument({
    openapi: '3.0.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/pets': {
        get: {
          responses: {
            '200': {
              description: 'A list of pets',
              content: { 'application/json': { schema: { type: 'array', items: { type: 'string' } } } }
            },
            '404': { description: 'Not found' }
          }
        }
      }
    }
  })

  assert(parsed.type === 'oas')

  const context = toGenerateContext({ oasDocument: parsed })
  const responses = new Responses({
    context,
    responses: parsed.value.operations[0].responses,
    destinationPath: DOC
  })

  // Both codes documented; the no-content 404 renders heading-only.
  assertEquals(
    responses.toString(),
    [
      '## Responses',
      '### `200` — A list of pets',
      '`string[]`',
      '### `404` — Not found'
    ].join('\n\n')
  )
})

Deno.test('Responses - surfaces a non-JSON content type and its schema', () => {
  const parsed = toParsedDocument({
    openapi: '3.0.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/download': {
        get: {
          responses: {
            '200': {
              description: 'The file',
              content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } }
            }
          }
        }
      }
    }
  })

  assert(parsed.type === 'oas')

  const context = toGenerateContext({ oasDocument: parsed })
  const responses = new Responses({
    context,
    responses: parsed.value.operations[0].responses,
    destinationPath: DOC
  })

  assertEquals(
    responses.toString(),
    [
      '## Responses',
      '### `200` — The file\n\nContent type: `application/octet-stream`\n\n`string` binary'
    ].join('\n\n')
  )
})

Deno.test('Responses - renders the JSON schema when a non-JSON media type comes first', () => {
  const parsed = toParsedDocument({
    openapi: '3.0.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/pets': {
        get: {
          responses: {
            '200': {
              description: 'A pet',
              content: {
                'text/plain': { schema: { type: 'string' } },
                'application/vnd.api+json': {
                  schema: { type: 'object', properties: { id: { type: 'integer' } } }
                }
              }
            }
          }
        }
      }
    }
  })

  assert(parsed.type === 'oas')

  const context = toGenerateContext({ oasDocument: parsed })
  const responses = new Responses({
    context,
    responses: parsed.value.operations[0].responses,
    destinationPath: DOC
  })

  assertEquals(
    responses.toString(),
    [
      '## Responses',
      '### `200` — A pet\n\nContent types: `text/plain`, `application/vnd.api+json`\n\n`object`\n- **id** `integer`'
    ].join('\n\n')
  )
})

Deno.test('Responses - a text/plain-only response still renders its schema', () => {
  const parsed = toParsedDocument({
    openapi: '3.0.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/greeting': {
        get: {
          responses: {
            '200': { description: 'A greeting', content: { 'text/plain': { schema: { type: 'string' } } } }
          }
        }
      }
    }
  })

  assert(parsed.type === 'oas')

  const context = toGenerateContext({ oasDocument: parsed })
  const responses = new Responses({
    context,
    responses: parsed.value.operations[0].responses,
    destinationPath: DOC
  })

  assertEquals(
    responses.toString(),
    ['## Responses', '### `200` — A greeting\n\nContent type: `text/plain`\n\n`string`'].join('\n\n')
  )
})

Deno.test('Responses - the sample keeps an example that is 0, false or an empty string', () => {
  const parsed = toParsedDocument({
    openapi: '3.0.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/pets': {
        get: {
          responses: {
            '200': {
              description: 'A pet',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      name: { type: 'string', example: 'Fido' },
                      visits: { type: 'integer', example: 0 },
                      adopted: { type: 'boolean', example: false },
                      nickname: { type: 'string', example: '' }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  })

  assert(parsed.type === 'oas')

  const context = toGenerateContext({ oasDocument: parsed })
  const responses = new Responses({
    context,
    responses: parsed.value.operations[0].responses,
    destinationPath: DOC
  })

  assertEquals(
    responses.toString(),
    [
      '## Responses',
      '### `200` — A pet',
      '`object`\n- **name** `string`\n- **visits** `integer`\n- **adopted** `boolean`\n- **nickname** `string`',
      '```json\n{\n  "name": "Fido",\n  "visits": 0,\n  "adopted": false,\n  "nickname": ""\n}\n```'
    ].join('\n\n')
  )
})

// core 0.76 returns an explicit `null`, where it went on to the example of
// the property before. The response must not lose its sample.
Deno.test('Responses - a response whose example is null has the sample null', () => {
  const parsed = toParsedDocument({
    openapi: '3.0.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/pets': {
        get: {
          responses: {
            '200': {
              description: 'A pet',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    nullable: true,
                    example: null,
                    properties: { name: { type: 'string', example: 'Fido' } }
                  }
                }
              }
            }
          }
        }
      }
    }
  })

  assert(parsed.type === 'oas')

  const context = toGenerateContext({ oasDocument: parsed })
  const responses = new Responses({
    context,
    responses: parsed.value.operations[0].responses,
    destinationPath: DOC
  })

  assertStringIncludes(responses.toString(), '\n\nExample: `null`')
})

/** The section of one JSON response with `schema`. */
const toSection = (schema: OpenAPIV3.SchemaObject): string => {
  const parsed = toParsedDocument({
    openapi: '3.0.3',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/pets': {
        get: { responses: { '200': { description: 'A pet', content: { 'application/json': { schema } } } } }
      }
    }
  })

  assert(parsed.type === 'oas')

  return new Responses({
    context: toGenerateContext({ oasDocument: parsed }),
    responses: parsed.value.operations[0].responses,
    destinationPath: DOC
  }).toString()
}

const petSchema: OpenAPIV3.SchemaObject = {
  type: 'object',
  properties: { name: { type: 'string', example: 'Fido' } }
}

Deno.test('Responses - an allOf that adds a required property has the examples of its properties, not that of one member', () => {
  const section = toSection({
    allOf: [
      { ...petSchema, example: { name: 'Rex' } },
      { type: 'object', properties: { breed: { type: 'string', example: 'Beagle' } }, required: ['breed'] }
    ]
  })

  assertStringIncludes(section, '```json\n{\n  "name": "Fido",\n  "breed": "Beagle"\n}\n```')
})

Deno.test('Responses - the example beside an allOf of one member wins over the example of the member', () => {
  const section = toSection({ allOf: [{ ...petSchema, example: { name: 'Rex' } }], example: { name: 'Bella' } })

  assertStringIncludes(section, '```json\n{\n  "name": "Bella"\n}\n```')
})

Deno.test('Responses - the example beside an anyOf wins over the examples of its members', () => {
  const section = toSection({
    anyOf: [petSchema, { type: 'object', properties: { id: { type: 'integer' } } }],
    example: { id: 7 }
  })

  assertStringIncludes(section, '```json\n{\n  "id": 7\n}\n```')
})

Deno.test('Responses - a header with no schema renders its name and description, and a link with no target or description its name', () => {
  const parsed = toParsedDocument({
    openapi: '3.0.3',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/pets': {
        get: {
          responses: {
            '200': {
              description: 'Pets',
              headers: {
                'X-Rate': { description: 'Calls left', content: { 'text/plain': { schema: { type: 'integer' } } } }
              },
              links: { next: {} }
            }
          }
        }
      }
    }
  })

  assert(parsed.type === 'oas')

  const context = toGenerateContext({ oasDocument: parsed })
  const responses = new Responses({
    context,
    responses: parsed.value.operations[0].responses,
    destinationPath: DOC
  })

  assertEquals(
    responses.toString(),
    [
      '## Responses',
      '### `200` — Pets',
      '**Headers**\n\n- **X-Rate** — Calls left',
      '**Links**\n\n- **next**'
    ].join('\n\n')
  )
})
