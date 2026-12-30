import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { assert, assertEquals } from '@std/assert'
import { OasNumber } from '@skmtc/core/OasNumber'
import { OasObject } from '@skmtc/core/OasObject'
import { OasString } from '@skmtc/core/OasString'
import { Section, toRequestBodySection } from '../../src/snippets/Section.ts'
import { toGenerateContext } from '../helpers/toGenerateContext.ts'
import { toParsedDocument } from '../helpers/toParsedDocument.ts'
import { toContent } from '../../src/toContent.ts'
import { Present, nothing } from '@skmtc/core/Nothing'
import { fillers } from '@skmtc/core/testing'

/** The document the snippets are written in, suffixed as the engine names a projection's file. */
const DOC = normalizeWorkspacePath('@/docs/test.generated.md')

Deno.test('Section - renders heading, schema and a collated example', () => {
  const snippet = new Section({
    context: toGenerateContext(),
    destinationPath: DOC,
    title: 'Request body',
    schema: new Present(new OasObject({ ...fillers.OasObject, properties: { id: new OasNumber({ ...fillers.OasNumber, example: new Present(1) }) }, required: ['id'] })),
    description: nothing,
    mediaTypes: [],
    required: false
  })

  assertEquals(
    snippet.toString(),
    '## Request body\n\n`object`\n- **id** `number` required\n\n```json\n{\n  "id": 1\n}\n```'
  )
})

Deno.test('Section - omits the example block when there are no examples', () => {
  const snippet = new Section({
    context: toGenerateContext(),
    destinationPath: DOC,
    title: 'Request body',
    schema: new Present(new OasObject({ ...fillers.OasObject, properties: { id: new OasNumber(fillers.OasNumber) } })),
    description: nothing,
    mediaTypes: [],
    required: false
  })

  assertEquals(snippet.toString(), '## Request body\n\n`object`\n- **id** `number`')
})

Deno.test('Section - renders a description without a schema', () => {
  const snippet = new Section({
    context: toGenerateContext(),
    destinationPath: DOC,
    title: 'Response',
    schema: nothing,
    description: new Present('Pet found.'),
    mediaTypes: [],
    required: false
  })

  assertEquals(snippet.toString(), '## Response\n\nPet found.')
})

Deno.test('Section - lists the media types it is given', () => {
  const binary = new Section({
    context: toGenerateContext(),
    destinationPath: DOC,
    title: 'Request body',
    schema: new Present(new OasString({ ...fillers.OasString, format: new Present('binary') })),
    description: nothing,
    mediaTypes: ['application/octet-stream'],
    required: false
  })

  assertEquals(
    binary.toString(),
    '## Request body\n\nContent type: `application/octet-stream`\n\n`string` binary'
  )
})

Deno.test('toContent - lists a non-JSON media type, but not a plain single application/json', () => {
  const parsed = toParsedDocument({
    openapi: '3.0.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/upload': {
        post: {
          requestBody: { content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } } },
          responses: { '200': { description: 'ok', content: { 'application/json': { schema: { type: 'string' } } } } }
        }
      }
    }
  })
  assert(parsed.type === 'oas')
  const [operation] = parsed.value.operations
  assert(operation !== undefined)

  const requestBody = operation.requestBody
  assert(Present.is(requestBody) && !requestBody.inner.isRef())
  assertEquals(toContent(requestBody.inner.content).listedMediaTypes, ['application/octet-stream'])

  const response = operation.responses['200']
  assert(response !== undefined && !response.isRef())
  assertEquals(toContent(response.content).listedMediaTypes, [])
})

Deno.test('toRequestBodySection - a body with a description and no schema is a section, and one with neither is nothing', () => {
  const parsed = toParsedDocument({
    openapi: '3.0.0',
    info: { title: 'Test', version: '1.0.0' },
    paths: {
      '/described': {
        post: { requestBody: { description: 'Any bytes', content: {} }, responses: { '204': { description: 'ok' } } }
      },
      '/empty': {
        post: { requestBody: { content: {} }, responses: { '204': { description: 'ok' } } }
      }
    }
  })
  assert(parsed.type === 'oas')

  const context = toGenerateContext({ oasDocument: parsed })
  const [described, empty] = parsed.value.operations
  assert(described !== undefined && empty !== undefined)

  const section = toRequestBodySection({ context, requestBody: described.requestBody, destinationPath: DOC })

  assertEquals(`${section}`, '## Request body\n\nAny bytes')
  assertEquals(toRequestBodySection({ context, requestBody: empty.requestBody, destinationPath: DOC }), nothing)
})
