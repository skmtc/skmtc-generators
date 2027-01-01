/**
 * One rule splits a wire name and a rename into words (spec R2): a run of
 * capitals splits only before a word of three letters or more.
 */
import { assertEquals, assertStringIncludes } from '@std/assert'
import { run } from './run.ts'
import { assertNoResultErrors, toDocumentObject } from './support.ts'

const document = toDocumentObject({
  openapi: '3.0.3',
  info: { title: 'Images', version: '1' },
  paths: {
    '/images': {
      post: {
        summary: 'Upload an image',
        parameters: [{ name: 'zoneID', in: 'query', schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  requireSignedURLs: { type: 'boolean' },
                  ipv4Cidr: { type: 'string' },
                  httpConfig: { type: 'object', properties: { maxURLLength: { type: 'integer' } } },
                  signed: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'OK' } },
      },
    },
  },
}, 'flag names document')

const { artifacts, manifest } = run({
  document,
  enrichments: { '/images': { post: { main: { properties: { signed: { name: 'signedURLs' } } } } } },
})
const upload = artifacts['src/cli/images/create.generated.ts']

Deno.test('a flag from a wire name splits at a capital after a digit, and in a run of capitals before a word', () => {
  assertNoResultErrors(manifest)

  assertStringIncludes(upload, `'--ipv4-cidr <value>'`)
  assertStringIncludes(upload, `'--http-config-max-url-length <value>'`)
  assertStringIncludes(upload, `'--zone-id <value>'`)
})

Deno.test('a plural of capitals stays one word', () => {
  assertStringIncludes(upload, `'--require-signed-urls'`)
  assertEquals(upload.includes('--require-signed-ur-ls'), false)
})

Deno.test('a flag from a rename splits by the same rule', () => {
  assertStringIncludes(upload, `'--signed-urls <value>'`)
})
